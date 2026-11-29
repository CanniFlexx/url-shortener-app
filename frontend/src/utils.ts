import { ApiError } from "./api";
import { MAX_URL_LENGTH, SHORT_BASE } from "./config";

export const shortLinkFor = (code: string) => `${SHORT_BASE}/${code}`;

export const stripProtocol = (url: string) => url.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "").replace(/\/$/, "");

export function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return stripProtocol(url).split("/")[0] || url;
  }
}

/** Stable hue (0-359) for a string, used to tint link avatars. */
export function hueFor(text: string): number {
  let hash = 0;
  for (const ch of text) hash = (hash * 31 + ch.codePointAt(0)!) % 360;
  return hash;
}

const dateFormat = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });

export function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : dateFormat.format(date);
}

export function errorMessage(err: unknown): string {
  return err instanceof ApiError ? err.message : "Something went wrong. Please try again.";
}

export type UrlCheck = { ok: true; url: string } | { ok: false; error: string };

/** Adds https:// when missing and accepts only plain http(s) web addresses. */
export function checkUrl(input: string): UrlCheck {
  let value = input.trim();
  if (!value) return { ok: false, error: "Paste a link to shorten." };
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) value = `https://${value}`;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return { ok: false, error: "That doesn't look like a valid web address." };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, error: "Only http:// and https:// links can be shortened." };
  }
  if (url.username || url.password || (!url.hostname.includes(".") && url.hostname !== "localhost")) {
    return { ok: false, error: "That doesn't look like a valid web address." };
  }
  if (url.href.length > MAX_URL_LENGTH) {
    return { ok: false, error: `Links longer than ${MAX_URL_LENGTH} characters aren't supported yet.` };
  }
  return { ok: true, url: url.href };
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}

const compact = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });
const full = new Intl.NumberFormat();

/** Full numbers under 10,000, compact above (12.9K). */
export const formatCount = (n: number) => (Math.abs(n) < 10_000 ? full.format(n) : compact.format(n));

/** "2026-11-29" -> local Date at midnight (no UTC shift). */
export function parseDay(day: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
}

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

export function timeAgo(iso: string, now: number): string {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000);
  if (seconds > -45) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes > -60) return relative.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (hours > -24) return relative.format(hours, "hour");
  return relative.format(Math.round(hours / 24), "day");
}
