import { useState, type FormEvent } from "react";
import { api, ApiError } from "../api";
import { SHORT_BASE } from "../config";
import { errorMessage, stripProtocol } from "../utils";
import { Brand, CheckIcon, EyeIcon, EyeOffIcon, LinkIcon } from "./Icons";
import { useToast } from "./Toast";

type Mode = "login" | "register";

const USERNAME_RE = /^[A-Za-z0-9_.-]{3,30}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(mode: Mode, username: string, email: string, password: string): string | null {
  if (mode === "login") return username && password ? null : "Enter your username and password.";
  if (!USERNAME_RE.test(username)) return "Username must be 3–30 characters: letters, numbers, dots, dashes or underscores.";
  if (!EMAIL_RE.test(email)) return "Enter a valid email address.";
  if (password.length < 8) return "Password must be at least 8 characters.";
  return null;
}

export function AuthPage({ onSignedIn }: { onSignedIn: (token: string) => void }) {
  const [mode, setMode] = useState<Mode>("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const notify = useToast();

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const name = username.trim();
    const mail = email.trim();
    const problem = validate(mode, name, mail, password);
    if (problem) {
      setError(problem);
      return;
    }

    setError(null);
    setBusy(true);
    let registered = false;
    try {
      if (mode === "register") {
        await api.register(name, mail, password);
        registered = true;
      }
      const { token } = await api.login(name, password);
      if (registered) notify(`Welcome, ${name}! Your account is ready.`);
      onSignedIn(token);
    } catch (err) {
      setBusy(false);
      if (registered) {
        setMode("login");
        setError(`Account created, but signing in failed: ${errorMessage(err)}`);
      } else if (mode === "login" && err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        setError("Incorrect username or password.");
      } else {
        setError(errorMessage(err));
      }
    }
  }

  const isLogin = mode === "login";

  return (
    <div className="auth">
      <aside className="auth-hero">
        <Brand />
        <div className="auth-hero-body">
          <h1>Turn long, messy links into short ones worth sharing.</h1>
          <p>Paste any web address, get a compact link in a second, and keep every link you make in one tidy dashboard.</p>

          <div className="demo" aria-hidden="true">
            <div className="demo-row demo-long">
              <span className="demo-label">Before</span>
              <span className="demo-url">https://www.example.com/blog/2026/11/launch-notes?utm_source=newsletter&amp;utm_campaign=fall</span>
            </div>
            <div className="demo-arrow" />
            <div className="demo-row demo-short">
              <span className="demo-label">After</span>
              <span className="demo-url">
                <LinkIcon size={15} /> {stripProtocol(SHORT_BASE)}/k7Qm2xPa
              </span>
            </div>
          </div>

          <ul className="perks">
            <li><CheckIcon size={16} /> 8-character links, created instantly</li>
            <li><CheckIcon size={16} /> A private dashboard for everything you shorten</li>
            <li><CheckIcon size={16} /> Copy and share in one click</li>
          </ul>
        </div>
        <p className="auth-hero-foot">© {new Date().getFullYear()} shortener</p>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <h2>{isLogin ? "Welcome back" : "Create your account"}</h2>
          <p className="muted">{isLogin ? "Log in to manage your links." : "It's free and takes less than a minute."}</p>

          <div className="segmented" role="tablist" aria-label="Choose login or sign up">
            <button type="button" role="tab" aria-selected={isLogin} className={isLogin ? "active" : ""} onClick={() => switchMode("login")}>
              Log in
            </button>
            <button type="button" role="tab" aria-selected={!isLogin} className={!isLogin ? "active" : ""} onClick={() => switchMode("register")}>
              Sign up
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <label className="field">
              <span>Username</span>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                autoFocus
                placeholder="jane_doe"
              />
            </label>

            {!isLogin && (
              <label className="field">
                <span>Email</span>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="jane@example.com" />
              </label>
            )}

            <label className="field">
              <span>Password</span>
              <span className="input-with-action">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={isLogin ? "current-password" : "new-password"}
                  placeholder={isLogin ? "Your password" : "At least 8 characters"}
                />
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                </button>
              </span>
            </label>

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? <span className="spinner" aria-hidden="true" /> : null}
              {busy ? (isLogin ? "Logging in…" : "Creating account…") : isLogin ? "Log in" : "Create account"}
            </button>
          </form>

          <p className="auth-switch muted">
            {isLogin ? "New here? " : "Already have an account? "}
            <button type="button" className="link-btn" onClick={() => switchMode(isLogin ? "register" : "login")}>
              {isLogin ? "Create an account" : "Log in"}
            </button>
          </p>
        </div>
      </main>
    </div>
  );
}
