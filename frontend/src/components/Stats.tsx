import type { UrlMapping } from "../api";
import { CalendarIcon, ClickIcon, LinkIcon } from "./Icons";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function Stats({ links }: { links: UrlMapping[] | null }) {
  const list = links ?? [];
  const clicks = list.reduce((sum, l) => sum + (l.clickCount ?? 0), 0);
  const thisWeek = list.filter((l) => Date.now() - new Date(l.createdDate).getTime() < WEEK_MS).length;
  const show = (n: number) => (links === null ? "—" : n.toLocaleString());

  return (
    <section className="stats" aria-label="Summary">
      <div className="stat card">
        <span className="stat-icon"><LinkIcon size={18} /></span>
        <span className="stat-label">Total links</span>
        <span className="stat-value">{show(list.length)}</span>
      </div>
      <div className="stat card">
        <span className="stat-icon"><ClickIcon size={18} /></span>
        <span className="stat-label">Total clicks</span>
        <span className="stat-value">{show(clicks)}</span>
      </div>
      <div className="stat card">
        <span className="stat-icon"><CalendarIcon size={18} /></span>
        <span className="stat-label">Created this week</span>
        <span className="stat-value">{show(thisWeek)}</span>
      </div>
    </section>
  );
}
