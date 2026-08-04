# Installation

Install the workspace dependencies:

```sh
pnpm install
```

## Configuration

All runtime settings come from the environment. `docker-compose.yml` ships a
development default for every variable, so the stack starts with no setup:

```sh
docker compose up -d --build
```

For anything beyond local development, copy the template and fill it in:

```sh
cp .env.example .env
openssl rand -hex 32   # JWT_SECRET
openssl rand -hex 32   # ENCRYPTION_KEY
```

`.env.example` is the reference for every supported variable. A few notes:

- **Secrets.** `JWT_SECRET` and `ENCRYPTION_KEY` have development placeholders.
  With `NODE_ENV=production` the backend validates its configuration at startup
  and refuses to boot while those placeholders (or a weak `JWT_SECRET`) are in
  use, so a deployment cannot silently run with a publicly known secret.
- **Backend URL.** Prometheus, Alertmanager, and the dashboard's nginx proxy all
  reach the API through `AINA_BACKEND_URL`. Change it together with
  `AINA_HTTP_PORT`.
- **Alert thresholds and scrape intervals.** These are rendered into the
  Prometheus config at image build time, so apply changes with
  `docker compose up -d --build prometheus`.
- **Alertmanager.** Its config is rendered at container start, which keeps the
  optional `ALERTMANAGER_WEBHOOK_TOKEN` out of the image. Setting the token
  makes Alertmanager send it and the backend require it.
- **Dashboard.** Client-side values (API prefix, refresh intervals) are compiled
  into the bundle; change them with
  `docker compose up -d --build dashboard`.

## Running the backend outside Docker

`apps/backend/.env` is loaded on startup for local runs; real environment
variables always take precedence, so containers and CI are unaffected.

```sh
pnpm --filter backend run start:dev
```
