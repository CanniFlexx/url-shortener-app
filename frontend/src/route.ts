import { useEffect, useState } from "react";

export type Route = { view: "links" } | { view: "analytics"; shortUrl: string | null };

/** Hash routes: #/links, #/analytics, #/analytics/<code>. No server config needed. */
export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  if (parts[0] === "analytics") return { view: "analytics", shortUrl: parts[1] ? decodeURIComponent(parts[1]) : null };
  return { view: "links" };
}

export const hrefFor = (route: Route) =>
  route.view === "links" ? "#/links" : route.shortUrl ? `#/analytics/${encodeURIComponent(route.shortUrl)}` : "#/analytics";

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return route;
}
