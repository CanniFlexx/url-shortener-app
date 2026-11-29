import { useState, type FormEvent } from "react";
import { api, isAuthError, type UrlMapping } from "../api";
import { checkUrl, errorMessage, shortLinkFor, stripProtocol } from "../utils";
import { CopyButton } from "./CopyButton";
import { ExternalIcon, LinkIcon, SparkIcon } from "./Icons";

type Props = {
  token: string;
  onCreated: (link: UrlMapping) => void;
  onAuthError: () => void;
};

export function ShortenForm({ token, onCreated, onAuthError }: Props) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<UrlMapping | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const check = checkUrl(value);
    if (!check.ok) {
      setError(check.error);
      return;
    }

    setError(null);
    setBusy(true);
    try {
      const link = await api.shorten(token, check.url);
      setResult(link);
      setValue("");
      onCreated(link);
    } catch (err) {
      if (isAuthError(err)) onAuthError();
      else setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const shortLink = result ? shortLinkFor(result.shortUrl) : "";

  return (
    <section className="card create" aria-labelledby="create-title">
      <div className="create-head">
        <span className="create-badge">
          <SparkIcon size={16} />
        </span>
        <div>
          <h2 id="create-title">Shorten a link</h2>
          <p className="muted">Paste a long URL. We'll add https:// if you leave it out.</p>
        </div>
      </div>

      <form className="create-form" onSubmit={handleSubmit} noValidate>
        <label className="url-input">
          <LinkIcon size={18} />
          <span className="sr-only">Long URL</span>
          <input
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              if (error) setError(null);
            }}
            placeholder="https://example.com/a/very/long/link"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={error ? true : undefined}
          />
        </label>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy && <span className="spinner" aria-hidden="true" />}
          {busy ? "Shortening…" : "Shorten"}
        </button>
      </form>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {result && (
        <div className="result" aria-live="polite">
          <div className="result-text">
            <span className="result-label">Your short link is ready</span>
            <a className="result-link" href={shortLink} target="_blank" rel="noopener noreferrer">
              {stripProtocol(shortLink)}
            </a>
            <span className="result-original" title={result.originalUrl}>
              → {result.originalUrl}
            </span>
          </div>
          <div className="result-actions">
            <CopyButton text={shortLink} variant="primary" />
            <a className="btn btn-secondary btn-sm" href={shortLink} target="_blank" rel="noopener noreferrer">
              <ExternalIcon size={16} />
              <span>Open</span>
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
