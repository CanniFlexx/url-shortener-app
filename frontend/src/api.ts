export type UrlMapping = {
  id: number;
  originalUrl: string;
  shortUrl: string;
  clickCount: number;
  createdDate: string;
  username: string;
};

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type RequestOptions = { method?: "GET" | "POST"; body?: unknown; token?: string };

/** Pulls a readable message out of a Spring error body (JSON or plain text). */
function messageFrom(text: string): string | null {
  if (!text) return null;
  try {
    const data = JSON.parse(text);
    if (typeof data?.message === "string" && data.message) return data.message;
    if (typeof data?.error === "string" && data.error) return data.error;
  } catch {
    if (text.length < 200 && !text.trimStart().startsWith("<")) return text;
  }
  return null;
}

async function request<T>(path: string, { method = "GET", body, token }: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.");
  }

  const text = await res.text();
  if (!res.ok) {
    const fallback =
      res.status >= 500
        ? "The server hit an error. Is the backend running on port 8080?"
        : `Request failed (${res.status}).`;
    throw new ApiError(res.status, messageFrom(text) ?? fallback);
  }

  const isJson = (res.headers.get("content-type") ?? "").includes("application/json");
  return (isJson && text ? JSON.parse(text) : text) as T;
}

export const api = {
  login: (username: string, password: string) =>
    request<{ token: string }>("/api/auth/public/login", { method: "POST", body: { username, password } }),

  register: (username: string, email: string, password: string) =>
    request<string>("/api/auth/public/register", { method: "POST", body: { username, email, password } }),

  shorten: (token: string, originalUrl: string) =>
    request<UrlMapping>("/api/urls/shorten", { method: "POST", body: { originalUrl }, token }),

  myUrls: (token: string) => request<UrlMapping[]>("/api/urls/myurls", { token }),
};

/** The backend answers 401 or 403 when a token is missing, invalid or expired. */
export const isAuthError = (err: unknown) =>
  err instanceof ApiError && (err.status === 401 || err.status === 403);

// ---------- Analytics ----------

export type RangeDays = 7 | 30 | 90;
export type NamedCount = { name: string; clicks: number };

export type AnalyticsReport = {
  days: RangeDays;
  timezone: string;
  link: { id: number; shortUrl: string; originalUrl: string; createdDate: string } | null;
  totals: { clicks: number; previousClicks: number; allTimeClicks: number; activeLinks: number };
  daily: { date: string; clicks: number }[];
  topLinks: { shortUrl: string; originalUrl: string; clicks: number }[];
  breakdowns: { sources: NamedCount[]; devices: NamedCount[]; browsers: NamedCount[]; os: NamedCount[] };
  recent: ClickEvent[];
};

export type ClickEvent = {
  id: number;
  shortUrl: string;
  at: string;
  source: string;
  device: string;
  browser: string;
  os: string;
};

/** Pushed by the server for every human click on one of your links. */
export type LiveClick = Omit<ClickEvent, "id"> & { clickId: number; linkId: number };

const timezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

export const analyticsApi = {
  summary: (token: string, days: RangeDays) =>
    request<AnalyticsReport>(`/api/analytics/summary?days=${days}&tz=${encodeURIComponent(timezone())}`, { token }),

  link: (token: string, shortUrl: string, days: RangeDays) =>
    request<AnalyticsReport>(
      `/api/analytics/links/${encodeURIComponent(shortUrl)}?days=${days}&tz=${encodeURIComponent(timezone())}`,
      { token },
    ),
};
