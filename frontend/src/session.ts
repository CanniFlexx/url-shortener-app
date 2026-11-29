export type Session = { token: string; username: string; expiresAt: number | null };

const KEY = "urlshortener.token";

function decodePayload(token: string): { sub?: string; exp?: number } | null {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(part.padEnd(Math.ceil(part.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

export function sessionFromToken(token: string): Session {
  const payload = decodePayload(token);
  return {
    token,
    username: payload?.sub ?? "there",
    expiresAt: typeof payload?.exp === "number" ? payload.exp * 1000 : null,
  };
}

export function loadSession(): Session | null {
  try {
    const token = localStorage.getItem(KEY);
    if (!token) return null;
    const session = sessionFromToken(token);
    if (session.expiresAt !== null && session.expiresAt <= Date.now()) {
      localStorage.removeItem(KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export function saveSession(session: Session) {
  try {
    localStorage.setItem(KEY, session.token);
  } catch {
    /* storage unavailable: the session just won't survive a reload */
  }
}

export function clearSession() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
