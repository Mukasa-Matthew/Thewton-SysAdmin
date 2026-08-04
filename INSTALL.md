# Installation

**Thewton SysAdmin** (short: **Thewton**) is distributed as a git repository
(Moodle-style). On a clean Ubuntu server you clone the repo, run the install
script, start the stack, and finish the in-browser setup wizard. No ISO or OVA
image is required.

## Requirements

- Ubuntu 22.04+ (or any host with Docker Engine + Compose v2)
- ~4 GB RAM recommended for the full monitoring stack
- Outbound network access to pull container images
- Open TCP port for the dashboard (default **3000**)

## Clean Ubuntu: clone → wizard

```sh
git clone https://github.com/Mukasa-Matthew/Thewton-SysAdmin.git thewton
cd thewton
./scripts/install.sh              # installs Docker on Ubuntu if missing
./scripts/start.sh                # builds and starts the stack
```

Open **http://\<server-ip\>:3000**. On first boot the setup wizard runs automatically
(`wizardCompleted` is false). Create the organization and first administrator, then
sign in.

Stop later with `./scripts/stop.sh` (data volumes are kept).

### Production secrets on first install

For a real deployment, generate a `.env` with strong secrets before starting:

```sh
./scripts/install.sh --production
./scripts/start.sh
```

This copies `.env.example` → `.env`, sets `NODE_ENV=production`, and fills
`JWT_SECRET`, `ENCRYPTION_KEY`, and a random Postgres password. The backend
**refuses to start** in production with the development JWT secret, a weak secret,
or the placeholder encryption key.

## Quick start (development / demo)

No `.env` file is required:

```sh
docker compose up -d --build
# or: ./scripts/start.sh
```

Open [http://localhost:3000](http://localhost:3000). Compose and the backend supply
development defaults so a fresh clone boots without editing environment files.

## Optional: local tooling outside Docker

```sh
pnpm install
pnpm --filter backend run start:dev
```

The backend also starts without a `.env` in development and expects Postgres at
`localhost:5432` (the compose `postgres` service).

## Production configuration

Create or edit `.env` (or inject the same variables through your orchestrator):

```sh
cp .env.example .env
openssl rand -hex 32   # JWT_SECRET
openssl rand -hex 32   # ENCRYPTION_KEY
```

Set `NODE_ENV=production`. `DATABASE_URL` must match your Postgres credentials.

`.env.example` is the reference for every supported variable. Notes:

- **Backend URL.** Prometheus, Alertmanager, and the dashboard nginx proxy reach
  the API through `AINA_BACKEND_URL`. Keep it aligned with `AINA_HTTP_PORT`.
- **Alert thresholds and scrape intervals.** Rendered into the Prometheus config
  at image build time — apply with `docker compose up -d --build prometheus`.
- **Alertmanager.** Config is rendered at container start so
  `ALERTMANAGER_WEBHOOK_TOKEN` is not baked into the image. Set a token in
  production and do not expose Alertmanager publicly without one.
- **Dashboard.** Client-side values are compiled into the bundle; rebuild with
  `docker compose up -d --build dashboard`.
- **Published ports.** Prefer exposing only the dashboard (and TLS terminator)
  to users. Keep Prometheus, Loki, Postgres, and Redis off the public internet.

## Verify

```sh
curl -fsS http://localhost:3000/api/health
./scripts/load-test.sh    # optional latency smoke test
docker compose ps
```

## Documentation

| Guide | Audience |
|-------|----------|
| [docs/USER.md](docs/USER.md) | Operators using the dashboard day to day |
| [docs/ADMIN.md](docs/ADMIN.md) | Administrators configuring the platform |
| [docs/API.md](docs/API.md) | HTTP API reference |
| [docs/SECURITY.md](docs/SECURITY.md) | Security posture and hardening checklist |

## Upgrading

```sh
git pull
./scripts/start.sh
```

`start.sh` rebuilds images; the backend container runs `prisma migrate deploy`
before serving traffic.
