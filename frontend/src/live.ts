import type { LiveClick } from "./api";

export type LiveStatus = "connecting" | "live" | "offline";

type Handlers = {
  onClick: (click: LiveClick) => void;
  onStatus: (status: LiveStatus) => void;
  onAuthError: () => void;
};

/**
 * Subscribes to /api/analytics/stream (Server-Sent Events). Uses fetch rather than
 * EventSource because EventSource can't send the Authorization header.
 * Reconnects with backoff; returns a function that closes the stream.
 */
export function connectClickStream(token: string, handlers: Handlers): () => void {
  let stopped = false;
  let controller: AbortController | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let attempt = 0;

  async function connect() {
    if (stopped) return;
    handlers.onStatus("connecting");
    controller = new AbortController();
    try {
      const res = await fetch("/api/analytics/stream", {
        headers: { Authorization: `Bearer ${token}`, Accept: "text/event-stream" },
        signal: controller.signal,
        cache: "no-store",
      });
      if (res.status === 401 || res.status === 403) {
        stopped = true;
        handlers.onStatus("offline");
        handlers.onAuthError();
        return;
      }
      if (!res.ok || !res.body) throw new Error(`stream failed (${res.status})`);

      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        // SSE frames are separated by a blank line.
        let separator: RegExpExecArray | null;
        while ((separator = /\r?\n\r?\n/.exec(buffer))) {
          handleFrame(buffer.slice(0, separator.index));
          buffer = buffer.slice(separator.index + separator[0].length);
        }
      }
    } catch {
      if (stopped) return;
    }
    if (stopped) return;
    handlers.onStatus("offline");
    const delay = Math.min(15_000, 1_000 * 2 ** attempt++);
    retryTimer = setTimeout(connect, delay);
  }

  function handleFrame(frame: string) {
    let event = "message";
    const data: string[] = [];
    for (const line of frame.split(/\r?\n/)) {
      if (line.startsWith(":")) continue; // heartbeat comment
      const colon = line.indexOf(":");
      const field = colon === -1 ? line : line.slice(0, colon);
      const value = colon === -1 ? "" : line.slice(colon + 1).replace(/^ /, "");
      if (field === "event") event = value;
      else if (field === "data") data.push(value);
    }
    if (event === "ready") {
      attempt = 0;
      handlers.onStatus("live");
    } else if (event === "click" && data.length) {
      try {
        handlers.onClick(JSON.parse(data.join("\n")) as LiveClick);
      } catch {
        /* ignore malformed frames */
      }
    }
  }

  void connect();
  return () => {
    stopped = true;
    clearTimeout(retryTimer);
    controller?.abort();
  };
}
