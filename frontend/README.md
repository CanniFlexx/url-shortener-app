# Frontend

React 19 + TypeScript single-page app for the URL shortener, built with Vite.

## Run it

You need Node 20+ and the Spring Boot backend running on port 8080.

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
```

In development, Vite forwards every `/api/...` request to `http://localhost:8080`
(see `vite.config.ts`). The page and the API share one origin, so the backend
needs no CORS configuration.

| Script | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload on :5173 |
| `npm run typecheck` | TypeScript check only |
| `npm run build` | Type-check, then build to `dist/` |
| `npm run preview` | Serve the production build locally |

## Configuration

Copy `.env.example` to `.env.local` to override:

| Variable | Default | Purpose |
|---|---|---|
| `VITE_SHORT_URL_BASE` | `http://localhost:8080` | Base URL that short codes are appended to when shown and copied |

## What it covers

- **Sign up / log in:** sign-up logs you in automatically. The JWT is kept in
  `localStorage` and you're logged out automatically when it expires or the
  server rejects it.
- **Shorten:** adds `https://` when missing, and accepts only http(s) URLs
  of 255 characters or fewer, matching the backend's column size.
- **Your links:** list with search, sort (newest, oldest, most clicks), copy,
  and summary stats.
- Light and dark mode (follows the OS) and a mobile layout.

## Structure

```
src/
├── api.ts          fetch wrapper + typed backend calls
├── session.ts      JWT storage and expiry
├── config.ts       env-driven settings
├── utils.ts        URL checks, formatting, clipboard
├── App.tsx         chooses the auth page or the dashboard
├── styles.css      design tokens + all styles
└── components/     AuthPage, Dashboard, ShortenForm, Stats, LinkList, ...
```

## Known backend gaps the UI works around

- `GET /{shortUrl}` (the redirect) isn't built yet, so opening a short link
  fails. The dashboard shows a dismissible notice about this.
- Click counts are never incremented, so they always show 0.
- A wrong password returns `403` with an empty body. The UI turns that into
  "Incorrect username or password."
- The backend doesn't reject duplicate usernames. Registering a name twice
  breaks login for that name (500).
