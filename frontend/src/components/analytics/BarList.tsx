import type { ReactNode } from "react";
import { formatCount } from "../../utils";

type Row = { key: string; name: ReactNode; label: string; clicks: number; href?: string };

/**
 * Ranked horizontal bars (one hue, largest first): name, bar and figure per row.
 * Bars are scaled to the largest row; the share of the total is shown beside each figure.
 */
export function BarList({ rows, total, empty }: { rows: Row[]; total: number; empty: string }) {
  if (rows.length === 0 || total === 0) return <p className="bar-empty muted">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.clicks));

  return (
    <ul className="bar-list">
      {rows.map((row) => {
        const share = Math.round((row.clicks / total) * 100);
        const content = (
          <>
            <span className="bar-name" title={row.label}>{row.name}</span>
            <span className="bar-track" aria-hidden="true">
              <span className="bar-fill" style={{ width: `${Math.max(2, (row.clicks / max) * 100)}%` }} />
            </span>
            <span className="bar-value">
              <strong>{formatCount(row.clicks)}</strong>
              <span className="bar-share">{share}%</span>
            </span>
          </>
        );
        return (
          <li key={row.key} aria-label={`${row.label}: ${row.clicks} clicks, ${share}%`}>
            {row.href ? (
              <a className="bar-row bar-row-link" href={row.href}>{content}</a>
            ) : (
              <div className="bar-row">{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
