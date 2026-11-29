import { useCallback, useEffect, useRef, useState } from "react";
import { analyticsApi, ApiError, isAuthError, type AnalyticsReport, type LiveClick, type RangeDays, type UrlMapping } from "../../api";
import type { LiveStatus } from "../../live";
import { hrefFor } from "../../route";
import { errorMessage, formatDate, hostnameOf, shortLinkFor, stripProtocol } from "../../utils";
import { CopyButton } from "../CopyButton";
import { BackIcon, ExternalIcon, InfoIcon } from "../Icons";
import { BarList } from "./BarList";
import { KpiRow } from "./KpiRow";
import { LiveBadge, LiveFeed } from "./LiveFeed";
import { TrendChart, TrendTable } from "./TrendChart";

const RANGES: RangeDays[] = [7, 30, 90];
const RANGE_KEY = "urlshortener.analyticsRange";

function readRange(): RangeDays {
  try {
    const value = Number(localStorage.getItem(RANGE_KEY));
    return (RANGES as number[]).includes(value) ? (value as RangeDays) : 30;
  } catch {
    return 30;
  }
}

type Props = {
  token: string;
  links: UrlMapping[] | null;
  shortUrl: string | null;
  liveStatus: LiveStatus;
  lastLiveClick: LiveClick | null;
  onAuthError: () => void;
};

const BREAKDOWNS = [
  { key: "sources", title: "Sources", empty: "No visits in this period." },
  { key: "devices", title: "Devices", empty: "No devices yet." },
  { key: "browsers", title: "Browsers", empty: "No browsers yet." },
  { key: "os", title: "Operating systems", empty: "No operating systems yet." },
] as const;

export function AnalyticsView({ token, links, shortUrl, liveStatus, lastLiveClick, onAuthError }: Props) {
  const [days, setDays] = useState<RangeDays>(readRange);
  const [report, setReport] = useState<AnalyticsReport | null>(null);
  const [error, setError] = useState<{ status: number; message: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [showTable, setShowTable] = useState(false);
  const [fresh, setFresh] = useState<Set<number>>(() => new Set());
  const requestId = useRef(0);
  const reloadTimer = useRef<number | undefined>(undefined);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    try {
      const data = shortUrl ? await analyticsApi.link(token, shortUrl, days) : await analyticsApi.summary(token, days);
      if (id !== requestId.current) return;
      setReport(data);
      setError(null);
    } catch (err) {
      if (id !== requestId.current) return;
      if (isAuthError(err)) return onAuthError();
      setError({ status: err instanceof ApiError ? err.status : 0, message: errorMessage(err) });
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [token, shortUrl, days, onAuthError]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadRef = useRef(load);
  loadRef.current = load;

  // A click arrived over the live stream: highlight it and refresh the numbers.
  useEffect(() => {
    if (!lastLiveClick || (shortUrl && lastLiveClick.shortUrl !== shortUrl)) return;
    const key = lastLiveClick.clickId;
    setFresh((s) => new Set(s).add(key));
    setTimeout(() => setFresh((s) => {
      const next = new Set(s);
      next.delete(key);
      return next;
    }), 5000);
    window.clearTimeout(reloadTimer.current);
    reloadTimer.current = window.setTimeout(() => void loadRef.current(), 250);
  }, [lastLiveClick, shortUrl]);

  useEffect(() => () => window.clearTimeout(reloadTimer.current), []);

  function chooseRange(next: RangeDays) {
    setDays(next);
    try {
      localStorage.setItem(RANGE_KEY, String(next));
    } catch {
      /* ignore */
    }
  }

  const recent = report?.recent ?? [];

  const notFound = error?.status === 404;

  return (
    <div className="analytics">
      <div className="page-head page-head-row">
        <div>
          {shortUrl && (
            <a className="back-link" href={hrefFor({ view: "analytics", shortUrl: null })}>
              <BackIcon size={16} /> All links
            </a>
          )}
          <h1>{shortUrl ? "Link analytics" : "Analytics"}</h1>
          <p className="muted">
            {shortUrl ? "How this link is performing." : "Who's clicking your links, and from where."} Updates live as clicks happen.
          </p>
        </div>
        <LiveBadge status={liveStatus} />
      </div>

      <div className="filters" role="group" aria-label="Filters">
        <div className="segmented segmented-inline" role="radiogroup" aria-label="Date range">
          {RANGES.map((d) => (
            <button key={d} type="button" role="radio" aria-checked={days === d} className={days === d ? "active" : ""} onClick={() => chooseRange(d)}>
              {d} days
            </button>
          ))}
        </div>
        <label className="filter-select">
          <span className="sr-only">Link</span>
          <select
            className="select"
            value={shortUrl ?? ""}
            onChange={(e) => (window.location.hash = hrefFor({ view: "analytics", shortUrl: e.target.value || null }))}
          >
            <option value="">All links</option>
            {shortUrl && !links?.some((l) => l.shortUrl === shortUrl) && <option value={shortUrl}>/{shortUrl}</option>}
            {(links ?? []).map((l) => (
              <option key={l.id} value={l.shortUrl}>
                /{l.shortUrl} · {hostnameOf(l.originalUrl)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {notFound ? (
        <div className="card empty">
          <p className="empty-title">Link not found</p>
          <p className="muted">This short link doesn't exist, or it belongs to someone else.</p>
          <a className="btn btn-secondary btn-sm" href={hrefFor({ view: "analytics", shortUrl: null })}>
            Back to all analytics
          </a>
        </div>
      ) : !report ? (
        error ? (
          <div className="card empty">
            <p className="empty-title">Couldn't load analytics</p>
            <p className="muted">{error.message}</p>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()}>
              Try again
            </button>
          </div>
        ) : (
          <div className="analytics-loading" aria-busy="true" aria-label="Loading analytics">
            <div className="kpis">{[0, 1, 2, 3].map((i) => <div key={i} className="kpi card"><span className="sk sk-line" /><span className="sk sk-kpi" /></div>)}</div>
            <div className="card chart-card"><span className="sk sk-chart" /></div>
          </div>
        )
      ) : (
        <div className={loading ? "analytics-body is-refreshing" : "analytics-body"} aria-busy={loading}>
          {error && (
            <p className="form-error" role="alert">
              Couldn't refresh: {error.message}
            </p>
          )}

          {report.link && (
            <section className="card link-summary">
              <div className="link-summary-text">
                <a className="result-link" href={shortLinkFor(report.link.shortUrl)} target="_blank" rel="noopener noreferrer">
                  {stripProtocol(shortLinkFor(report.link.shortUrl))}
                </a>
                <a className="link-original" href={report.link.originalUrl} target="_blank" rel="noopener noreferrer" title={report.link.originalUrl}>
                  → {report.link.originalUrl}
                </a>
                <span className="kpi-note">Created {formatDate(report.link.createdDate)}</span>
              </div>
              <div className="result-actions">
                <CopyButton text={shortLinkFor(report.link.shortUrl)} />
                <a className="btn btn-secondary btn-sm" href={shortLinkFor(report.link.shortUrl)} target="_blank" rel="noopener noreferrer">
                  <ExternalIcon size={16} />
                  <span>Open</span>
                </a>
              </div>
            </section>
          )}

          {report.totals.allTimeClicks === 0 && (
            <div className="notice" role="note">
              <InfoIcon size={18} />
              <p>
                <strong>No clicks yet.</strong> Open a short link in another tab or share it. Each visit shows up here within a second.
              </p>
            </div>
          )}

          <KpiRow report={report} />

          <section className="card chart-card" aria-labelledby="trend-title">
            <div className="card-head">
              <div>
                <h2 id="trend-title">Clicks per day</h2>
                <p className="muted">Last {report.days} days · {report.timezone}</p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" aria-pressed={showTable} onClick={() => setShowTable((v) => !v)}>
                {showTable ? "Show chart" : "Show table"}
              </button>
            </div>
            {showTable ? <TrendTable data={report.daily} /> : <TrendChart data={report.daily} days={report.days} />}
          </section>

          {!report.link && (
            <section className="card list-card" aria-labelledby="top-title">
              <div className="card-head">
                <h2 id="top-title">Top links</h2>
                <span className="kpi-note">Select a link to see its analytics</span>
              </div>
              <BarList
                total={report.totals.clicks}
                empty="No clicks in this period."
                rows={report.topLinks.map((l) => ({
                  key: l.shortUrl,
                  label: `/${l.shortUrl} → ${l.originalUrl}`,
                  clicks: l.clicks,
                  href: hrefFor({ view: "analytics", shortUrl: l.shortUrl }),
                  name: (
                    <>
                      <span className="mono">/{l.shortUrl}</span> <span className="muted">{hostnameOf(l.originalUrl)}</span>
                    </>
                  ),
                }))}
              />
            </section>
          )}

          <div className="breakdown-grid">
            {BREAKDOWNS.map((b) => (
              <section key={b.key} className="card list-card" aria-labelledby={`bd-${b.key}`}>
                <div className="card-head">
                  <h2 id={`bd-${b.key}`}>{b.title}</h2>
                </div>
                <BarList
                  total={report.totals.clicks}
                  empty={b.empty}
                  rows={report.breakdowns[b.key].map((r) => ({ key: r.name, name: r.name, label: r.name, clicks: r.clicks }))}
                />
              </section>
            ))}
          </div>

          <section className="card list-card" aria-labelledby="recent-title">
            <div className="card-head">
              <div>
                <h2 id="recent-title">Recent clicks</h2>
                <p className="muted">Latest visits{shortUrl ? " to this link" : " across your links"}, newest first</p>
              </div>
              <LiveBadge status={liveStatus} />
            </div>
            <LiveFeed clicks={recent} freshIds={fresh} showLink={!shortUrl} />
          </section>
        </div>
      )}
    </div>
  );
}
