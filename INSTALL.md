# Installation

## Quick start (no `.env` required)

Clone or fork the repository, then start the full stack:

```sh
docker compose up -d --build
```

Open [http://localhost:3000](http://localhost:3000). Every setting has a
development default in `docker-compose.yml` and in the backend itself, so the
platform boots without copying or editing any environment file.

## Optional: local tooling

If you want to run or change code outside Docker:

```sh
pnpm install
pnpm --filter backend run start:dev
```

The backend also starts without a `.env` file in development. It connects to
Postgres on `localhost:5432` (the compose `postgres` service) using the same
development secrets as the container stack. An optional `apps/backend/.env` is
still loaded when present, and real environment variables always win.

## Production configuration

For a real deployment, create a `.env` (or inject the same variables through
your orchestrator) and replace the development secrets:

```sh
cp .env.example .env
openssl rand -hex 32   # JWT_SECRET
openssl rand -hex 32   # ENCRYPTION_KEY
```

Set `NODE_ENV=production`. The backend validates configuration at startup and
refuses to boot while the development JWT secret, a weak secret, or the
placeholder encryption key is still in use. `DATABASE_URL` is required in
production.

`.env.example` is the reference for every supported variable. Notes:

- **Backend URL.** Prometheus, Alertmanager, and the dashboard's nginx proxy all
  reach the API through `AINA_BACKEND_URL`. Change it together with
  `AINA_HTTP_PORT`.
- **Alert thresholds and scrape intervals.** These are rendered into the
  Prometheus config at image build time, so apply changes with
  `docker compose up -d --build prometheus`.
- **Alertmanager.** Its config is rendered at container start, which keeps the
  optional `ALERTMANAGER_WEBHOOK_TOKEN` out of the image.
- **Dashboard.** Client-side values (API prefix, refresh intervals) are compiled
  into the bundle; change them with
  `docker compose up -d --build dashboard`.
