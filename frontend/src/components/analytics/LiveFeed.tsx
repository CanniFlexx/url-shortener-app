import { useEffect, useState } from "react";
import type { ClickEvent } from "../../api";
import type { LiveStatus } from "../../live";
import { hrefFor } from "../../route";
import { timeAgo } from "../../utils";

/** Re-renders every 30 s so "2 minutes ago" stays true. */
function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function LiveBadge({ status }: { status: LiveStatus }) {
  const label = status === "live" ? "Live" : status === "connecting" ? "Connecting…" : "Offline, retrying";
  return (
    <span className={`live-badge live-${status}`} role="status">
      <span className="live-dot" aria-hidden="true" />
      {label}
    </span>
  );
}

export function LiveFeed({ clicks, freshIds, showLink }: { clicks: ClickEvent[]; freshIds: Set<number>; showLink: boolean }) {
  const now = useNow();
  if (clicks.length === 0) {
    return <p className="bar-empty muted">No clicks yet. Open one of your short links and watch it appear here.</p>;
  }
  return (
    <ol className="feed">
      {clicks.map((c) => {
        return (
          <li key={c.id} className={freshIds.has(c.id) ? "feed-item is-fresh" : "feed-item"}>
            <time className="feed-time" dateTime={c.at} title={new Date(c.at).toLocaleString()}>
              {timeAgo(c.at, now)}
            </time>
            <span className="feed-main">
              {showLink && (
                <a className="feed-code" href={hrefFor({ view: "analytics", shortUrl: c.shortUrl })}>
                  /{c.shortUrl}
                </a>
              )}
              <span className="feed-source">{c.source === "Direct" ? "Direct visit" : `from ${c.source}`}</span>
            </span>
            <span className="feed-client">
              {c.device} · {c.browser} · {c.os}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
