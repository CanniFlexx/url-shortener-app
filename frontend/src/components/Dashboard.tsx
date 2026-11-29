import { useCallback, useEffect, useRef, useState } from "react";
import { api, isAuthError, type LiveClick, type UrlMapping } from "../api";
import { connectClickStream, type LiveStatus } from "../live";
import { hrefFor, useRoute } from "../route";
import type { Session } from "../session";
import { errorMessage } from "../utils";
import { AnalyticsView } from "./analytics/AnalyticsView";
import { Brand, ChartIcon, LinkIcon, LogoutIcon } from "./Icons";
import { LinkList } from "./LinkList";
import { ShortenForm } from "./ShortenForm";
import { Stats } from "./Stats";
import { useToast } from "./Toast";

const EXPIRED = "Your session expired. Please log in again.";

type Props = { session: Session; onSignOut: (reason?: string) => void };

export function Dashboard({ session, onSignOut }: Props) {
  const route = useRoute();
  const notify = useToast();
  const [links, setLinks] = useState<UrlMapping[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [newestId, setNewestId] = useState<number | null>(null);
  const [liveStatus, setLiveStatus] = useState<LiveStatus>("connecting");
  const [lastLiveClick, setLastLiveClick] = useState<LiveClick | null>(null);
  const expire = useCallback(() => onSignOut(EXPIRED), [onSignOut]);

  const load = useCallback(async () => {
    setLoadError(null);
    setLinks(null);
    try {
      setLinks(await api.myUrls(session.token));
    } catch (err) {
      if (isAuthError(err)) expire();
      else setLoadError(errorMessage(err));
    }
  }, [session.token, expire]);

  useEffect(() => {
    void load();
  }, [load]);

  // One live stream per session: keeps click counts current on every screen.
  const viewRef = useRef(route.view);
  viewRef.current = route.view;
  useEffect(
    () =>
      connectClickStream(session.token, {
        onStatus: setLiveStatus,
        onAuthError: expire,
        onClick: (click) => {
          setLinks((current) => current?.map((l) => (l.id === click.linkId ? { ...l, clickCount: l.clickCount + 1 } : l)) ?? current);
          setLastLiveClick(click);
          if (viewRef.current === "links") {
            notify(`New click on /${click.shortUrl}${click.source === "Direct" ? "" : ` from ${click.source}`}`);
          }
        },
      }),
    [session.token, expire, notify],
  );

  const handleCreated = useCallback((link: UrlMapping) => {
    setNewestId(link.id);
    setLinks((current) => [link, ...(current ?? []).filter((l) => l.id !== link.id)]);
  }, []);

  return (
    <div className="app">
      <header className="topbar">
        <div className="container topbar-inner">
          <a href={hrefFor({ view: "links" })} className="brand-link" aria-label="shortener home">
            <Brand />
          </a>
          <nav className="nav" aria-label="Main">
            <a href={hrefFor({ view: "links" })} aria-current={route.view === "links" ? "page" : undefined}>
              <LinkIcon size={16} />
              <span>Links</span>
            </a>
            <a href={hrefFor({ view: "analytics", shortUrl: null })} aria-current={route.view === "analytics" ? "page" : undefined}>
              <ChartIcon size={16} />
              <span>Analytics</span>
            </a>
          </nav>
          <div className="topbar-user">
            <span className="user-chip" title={session.username}>
              <span className="user-avatar" aria-hidden="true">{session.username.charAt(0).toUpperCase()}</span>
              <span className="hide-md">{session.username}</span>
            </span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onSignOut()} aria-label="Log out">
              <LogoutIcon size={16} />
              <span className="hide-md">Log out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="container main">
        {route.view === "analytics" ? (
          <AnalyticsView
            token={session.token}
            links={links}
            shortUrl={route.shortUrl}
            liveStatus={liveStatus}
            lastLiveClick={lastLiveClick}
            onAuthError={expire}
          />
        ) : (
          <>
            <div className="page-head">
              <h1>Hi, {session.username}</h1>
              <p className="muted">Create short links and keep track of everything you've shared.</p>
            </div>
            <ShortenForm token={session.token} onCreated={handleCreated} onAuthError={expire} />
            <Stats links={links} />
            <LinkList links={links} loadError={loadError} onRetry={load} highlightId={newestId} />
          </>
        )}
      </main>
    </div>
  );
}
