import { useMemo, useState, type CSSProperties } from "react";
import type { UrlMapping } from "../api";
import { formatDate, hostnameOf, hueFor, shortLinkFor, stripProtocol } from "../utils";
import { CopyButton } from "./CopyButton";
import { CalendarIcon, ChartIcon, ClickIcon, ExternalIcon, LinkIcon, SearchIcon } from "./Icons";
import { hrefFor } from "../route";

type Sort = "newest" | "oldest" | "clicks";

type Props = {
  links: UrlMapping[] | null;
  loadError: string | null;
  onRetry: () => void;
  highlightId: number | null;
};

const time = (l: UrlMapping) => new Date(l.createdDate).getTime() || 0;

export function LinkList({ links, loadError, onRetry, highlightId }: Props) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("newest");

  const visible = useMemo(() => {
    if (!links) return [];
    const q = query.trim().toLowerCase();
    const filtered = q
      ? links.filter((l) => l.originalUrl.toLowerCase().includes(q) || l.shortUrl.toLowerCase().includes(q))
      : links;
    return [...filtered].sort((a, b) => {
      if (sort === "clicks") return b.clickCount - a.clickCount || time(b) - time(a);
      const diff = time(b) - time(a) || b.id - a.id;
      return sort === "newest" ? diff : -diff;
    });
  }, [links, query, sort]);

  return (
    <section className="links" aria-labelledby="links-title">
      <div className="links-head">
        <h2 id="links-title">
          Your links {links && links.length > 0 && <span className="count">{links.length}</span>}
        </h2>
        {links && links.length > 0 && (
          <div className="links-tools">
            <label className="search">
              <SearchIcon size={16} />
              <span className="sr-only">Search links</span>
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search links" />
            </label>
            <label className="sr-only" htmlFor="sort">Sort links</label>
            <select id="sort" className="select" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="clicks">Most clicks</option>
            </select>
          </div>
        )}
      </div>

      {loadError ? (
        <div className="card empty">
          <p className="empty-title">Couldn't load your links</p>
          <p className="muted">{loadError}</p>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
            Try again
          </button>
        </div>
      ) : links === null ? (
        <ul className="link-list" aria-busy="true" aria-label="Loading links">
          {[0, 1, 2].map((i) => (
            <li key={i} className="card link-item skeleton">
              <span className="sk sk-avatar" />
              <span className="sk-lines">
                <span className="sk sk-line" />
                <span className="sk sk-line short" />
              </span>
            </li>
          ))}
        </ul>
      ) : links.length === 0 ? (
        <div className="card empty">
          <span className="empty-icon"><LinkIcon size={22} /></span>
          <p className="empty-title">No links yet</p>
          <p className="muted">Paste a long URL above to create your first short link.</p>
        </div>
      ) : visible.length === 0 ? (
        <div className="card empty">
          <p className="empty-title">No matches</p>
          <p className="muted">No links match “{query.trim()}”.</p>
        </div>
      ) : (
        <ul className="link-list">
          {visible.map((link) => (
            <LinkItem key={link.id} link={link} isNew={link.id === highlightId} />
          ))}
        </ul>
      )}
    </section>
  );
}

function LinkItem({ link, isNew }: { link: UrlMapping; isNew: boolean }) {
  const host = hostnameOf(link.originalUrl);
  const shortLink = shortLinkFor(link.shortUrl);

  return (
    <li className={`card link-item${isNew ? " is-new" : ""}`}>
      <span className="avatar" style={{ "--hue": hueFor(host) } as CSSProperties} aria-hidden="true">
        {host.charAt(0).toUpperCase() || "?"}
      </span>

      <div className="link-main">
        <div className="link-title">
          <span className="link-host">{host}</span>
          {isNew && <span className="pill">New</span>}
        </div>
        <a className="link-short" href={shortLink} target="_blank" rel="noopener noreferrer">
          {stripProtocol(shortLink)}
        </a>
        <a className="link-original" href={link.originalUrl} target="_blank" rel="noopener noreferrer" title={link.originalUrl}>
          {link.originalUrl}
        </a>
        <div className="link-meta">
          <span><ClickIcon size={14} /> {link.clickCount.toLocaleString()} {link.clickCount === 1 ? "click" : "clicks"}</span>
          <span><CalendarIcon size={14} /> {formatDate(link.createdDate)}</span>
        </div>
      </div>

      <div className="link-actions">
        <CopyButton text={shortLink} />
        <a className="btn btn-ghost btn-sm" href={hrefFor({ view: "analytics", shortUrl: link.shortUrl })} aria-label={`Analytics for ${shortLink}`}>
          <ChartIcon size={16} />
          <span className="hide-sm">Analytics</span>
        </a>
        <a className="btn btn-ghost btn-sm" href={link.originalUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open original link ${link.originalUrl}`}>
          <ExternalIcon size={16} />
          <span className="hide-sm">Original</span>
        </a>
      </div>
    </li>
  );
}
