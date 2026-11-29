import type { AnalyticsReport } from "../../api";
import { formatCount } from "../../utils";
import { ArrowDownIcon, ArrowUpIcon } from "../Icons";

/** Change vs the previous period of equal length. Huge percentages on tiny bases are shown as counts. */
function Delta({ current, previous }: { current: number; previous: number }) {
  const period = "vs previous period";
  if (current === previous) return <span className="delta delta-flat">No change {period}</span>;
  const up = current > previous;
  const diff = Math.abs(current - previous);
  const pct = previous === 0 ? Infinity : Math.round((diff / previous) * 100);
  const text = pct > 999 ? `${up ? "+" : "−"}${formatCount(diff)}` : `${up ? "+" : "−"}${pct}%`;
  return (
    <span className={`delta ${up ? "delta-up" : "delta-down"}`} title={`Previous period: ${previous.toLocaleString()} clicks`}>
      {up ? <ArrowUpIcon size={14} /> : <ArrowDownIcon size={14} />}
      <span>
        <span className="sr-only">{up ? "Up" : "Down"} </span>
        {text} {period}
      </span>
    </span>
  );
}

export function KpiRow({ report }: { report: AnalyticsReport }) {
  const { totals, daily, days, link, breakdowns } = report;
  const today = daily.at(-1)?.clicks ?? 0;
  const topSource = breakdowns.sources[0];

  return (
    <section className="kpis" aria-label="Key numbers">
      <div className="kpi card">
        <span className="kpi-label">Clicks, last {days} days</span>
        <span className="kpi-value">{formatCount(totals.clicks)}</span>
        <Delta current={totals.clicks} previous={totals.previousClicks} />
      </div>
      <div className="kpi card">
        <span className="kpi-label">Clicks today</span>
        <span className="kpi-value">{formatCount(today)}</span>
        <span className="kpi-note">In your time zone ({report.timezone})</span>
      </div>
      <div className="kpi card">
        <span className="kpi-label">All-time clicks</span>
        <span className="kpi-value">{formatCount(totals.allTimeClicks)}</span>
        <span className="kpi-note">{link ? "Since this link was created" : "Across all your links"}</span>
      </div>
      {link ? (
        <div className="kpi card">
          <span className="kpi-label">Top source</span>
          <span className="kpi-value kpi-value-text" title={topSource?.name}>{topSource ? topSource.name : "—"}</span>
          <span className="kpi-note">
            {topSource ? `${formatCount(topSource.clicks)} of ${formatCount(totals.clicks)} clicks` : "No clicks in this period"}
          </span>
        </div>
      ) : (
        <div className="kpi card">
          <span className="kpi-label">Links clicked</span>
          <span className="kpi-value">{formatCount(totals.activeLinks)}</span>
          <span className="kpi-note">At least one click in the last {days} days</span>
        </div>
      )}
    </section>
  );
}
