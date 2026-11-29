# url-shortener-app

A URL shortener with a Spring Boot REST API and a React frontend.

## Run locally

1. **PostgreSQL** on `localhost:5432`, with database `urlshortenerdb`, user `postgres`
   and password `1234` (see `src/main/resources/application.properties`).
2. **Backend** (JDK 25):
   ```bash
   sh ./mvnw spring-boot:run      # http://localhost:8080
   ```
3. **Frontend** (Node 20+):
   ```bash
   cd frontend && npm install && npm run dev   # http://localhost:5173
   ```

See [frontend/README.md](frontend/README.md) for frontend details.

## Features

- Sign up / log in (JWT)
- Shorten links; every visit to `/<code>` redirects (302) and is recorded
- Real-time analytics: clicks per day, top links, sources, devices, browsers, operating systems,
  and a live feed of recent clicks, pushed to the dashboard over Server-Sent Events.
  Bots and link-preview crawlers are recorded but excluded from the numbers.

## Deploy for free (Render + Neon)

Production runs as a **single Docker web service**: Spring Boot serves the API, the short-link
redirects, and the built React app from one origin. PostgreSQL is hosted on Neon.

1. **Database (Neon).** Create a free project at neon.com and copy its connection details.
   Convert the connection string to JDBC form:
   `jdbc:postgresql://<host>/<database>?sslmode=require`
2. **JWT secret.** Generate a new one (never reuse the dev value in `application.properties`):
   `openssl rand -base64 64 | tr -d '\n'`
3. **App (Render).** Push this repo to GitHub, then in Render choose **New → Blueprint** and
   select the repo. `render.yaml` creates the free web service and asks for:

   | Variable | Value |
   |---|---|
   | `SPRING_DATASOURCE_URL` | the JDBC URL from step 1 |
   | `SPRING_DATASOURCE_USERNAME` | Neon role (user) |
   | `SPRING_DATASOURCE_PASSWORD` | Neon password |
   | `JWT_SECRET` | the value from step 2 |

   Tables are created automatically on first start.

**Free-tier behaviour:** Render puts the service to sleep after 15 minutes without traffic, and the
next request wakes it (expect up to ~2 minutes). Live analytics streams are held in memory, so
keep the service at one instance.

Build the production image locally with `docker build -t url-shortener .`
