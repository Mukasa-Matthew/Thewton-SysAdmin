# Thewton SysAdmin

[![CI](https://github.com/Mukasa-Matthew/Thewton-SysAdmin/actions/workflows/ci.yml/badge.svg)](https://github.com/Mukasa-Matthew/Thewton-SysAdmin/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/Mukasa-Matthew/Thewton-SysAdmin)](https://github.com/Mukasa-Matthew/Thewton-SysAdmin/releases)

**Thewton** (full product name: **Thewton SysAdmin**) is an AI-powered infrastructure
intelligence platform from [Thewton Technologies](https://github.com/Mukasa-Matthew).
It helps operations teams **monitor**, **diagnose**, and **safely remediate** servers,
containers, and VMs — with institutional memory that improves every diagnosis.

> The LLM is a reasoning engine, not the memory. **Thewton** stores incidents,
> approved fixes, and patterns so explanations get better over time.

**Current release:** [v1.0.0](https://github.com/Mukasa-Matthew/Thewton-SysAdmin/releases/tag/v1.0.0)

---

## Who this is for

| Audience | What you’ll do |
|----------|----------------|
| **Operators** | Watch alerts, explain incidents, propose remediations, approve/execute restarts |
| **Administrators** | Install the stack, add servers & SSH keys, configure AI providers, harden production |
| **Viewers** | Read inventory, metrics, topology, memory, and automation history |

---

## What you get in 1.0

### Dashboard (http://localhost:3000)

| Area | What it does |
|------|----------------|
| **Overview** | Live estate snapshot — gauges, resource charts, reachability, firing alerts |
| **Servers** | Inventory with SSH checks, OS metadata, live metrics & logs |
| **Topology** | Hierarchical stack map (frontend → app → data → observability → hosts) with protocol-labeled communication links |
| **Alerts** | Prometheus/Alertmanager alerts with one-click **Explain** |
| **Memory** | Incidents, recurring patterns, knowledge base, per-server timeline |
| **Automation** | Propose → **approve** → execute → rollback (no auto-run) |
| **SSH Keys** | Agentless credentials (private keys encrypted, never shown) |
| **AI Settings** | Bring-your-own OpenAI-compatible, Azure, custom, or Ollama providers |

### Intelligent tracking (agentless)

Once a server is registered with SSH credentials, Thewton **automatically**
re-checks reachability/OS on a background interval, exposes monitoring-enabled
hosts to Prometheus service discovery, and raises CPU / memory / disk / down
alerts. Topology and dashboards are meant to reflect the live estate — not only
manual “check” clicks. Deeper scheduled discovery (containers/services per host)
continues to expand on that model.

### Safety model (automation)

Every remediation requires an explicit human **Approve** before **Execute**.
v1 supports restarting a systemd service, Docker container, or Proxmox/QEMU VM,
plus short sandboxed scripts. Successful actions can be rolled back from a
pre-execution snapshot when applicable.

### Stack (Docker Compose)

One `docker compose up` brings up the API, dashboard, Postgres (TimescaleDB),
Redis, Prometheus, Alertmanager, node-exporter, cAdvisor, Loki, and Promtail.

---

## Requirements

- **Docker Engine** + **Compose v2** (scripts can install these on Ubuntu)
- About **4 GB RAM** recommended for the full monitoring stack
- Outbound network access to pull images
- A free host port for the dashboard (default **3000**)

Supported install path: clean **Ubuntu 22.04+** (or any host that already has Docker).

---

## Install in minutes (recommended)

Moodle-style distribution: clone the repo, run the scripts, finish the wizard in a browser.

```sh
git clone https://github.com/Mukasa-Matthew/Thewton-SysAdmin.git thewton
cd thewton

./scripts/install.sh      # checks Docker; can install it on Ubuntu
./scripts/start.sh        # build + start; waits until /api/health is OK
```

1. Open **http://\<server-ip\>:3000** (or [http://localhost:3000](http://localhost:3000) locally).
2. Complete the **first-time setup wizard** (organization + first administrator).
3. Sign in and add an SSH key, then your first server.

Stop the stack (data volumes are kept):

```sh
./scripts/stop.sh
```

### Production install

Generate a `.env` with strong secrets before starting:

```sh
./scripts/install.sh --production
./scripts/start.sh
```

This sets `NODE_ENV=production` and random `JWT_SECRET` / `ENCRYPTION_KEY` /
Postgres password. The API **refuses to boot** in production with development
placeholder secrets.

Full detail: **[INSTALL.md](INSTALL.md)**.

### Demo / local (no `.env` required)

```sh
docker compose up -d --build
# or: ./scripts/start.sh
```

Development defaults are baked into Compose so a fresh clone just works.

---

## First hour after setup

1. **SSH Keys** — generate or paste a key Thewton will use for agentless access.
2. **Servers** — add hostname, SSH user, and key; Thewton starts periodic health checks automatically (you can still run **Check** anytime).
3. **AI Settings** — add OpenAI-compatible, Azure, custom URL, or Ollama (optional but needed for Explain).
4. Wait for metrics/alerts (Prometheus scrapes your estate via service discovery).
5. Open **Topology** for a hierarchical view of how services talk (HTTPS, Postgres, Redis, SSH, …).
6. On a firing alert, click **Explain** → review the incident in **Memory**.
7. From the incident or server page, **Propose remediation** → **Approve** → **Execute**.

Day-to-day UI guide: **[docs/USER.md](docs/USER.md)**  
Admin & hardening: **[docs/ADMIN.md](docs/ADMIN.md)** · **[docs/SECURITY.md](docs/SECURITY.md)**

---

## Roles at a glance

| Role | Can |
|------|-----|
| **Viewer** | Read inventory, metrics, alerts, memory, automation history |
| **Operator** | Manage servers, approve/execute automation, read audit |
| **Administrator** | Everything, including AI provider settings |

---

## Verify the install

```sh
curl -fsS http://localhost:3000/api/health
./scripts/load-test.sh          # optional latency smoke test
docker compose ps
```

A healthy response looks like: `{ "status": "ok", "uptime": …, "version": "1.0.0" }`.

---

## Documentation

| Document | Audience |
|----------|----------|
| [INSTALL.md](INSTALL.md) | Install, upgrade, production env vars |
| [docs/USER.md](docs/USER.md) | Operators using the dashboard |
| [docs/ADMIN.md](docs/ADMIN.md) | Admins configuring & operating the platform |
| [docs/API.md](docs/API.md) | HTTP API reference |
| [docs/SECURITY.md](docs/SECURITY.md) | Hardening checklist & public surfaces |
| [CHANGELOG.md](CHANGELOG.md) | Release notes |

---

## Upgrading

```sh
cd thewton
git pull
./scripts/start.sh
```

Images rebuild; the backend runs database migrations automatically on start.

---

## Repository layout (for developers)

```
apps/backend      NestJS API
apps/dashboard    Next.js App Router UI (static export → nginx)
packages/         Shared libraries (@aina/* internal package ids)
scripts/          install / start / stop / load-test
docs/             User, admin, API, security guides
infra/            Prometheus, Alertmanager, Promtail image builds
```

```sh
pnpm install
pnpm run lint
pnpm run test
pnpm run build
```

> Internal npm/env identifiers may still use a legacy `aina` prefix
> (`@aina/ai-core`, `AINA_HTTP_PORT`, etc.). The **product brand** is
> **Thewton** / **Thewton SysAdmin**.

---

## What’s not in 1.0 yet

Roadmap Phase 9 (deferred): LDAP/Active Directory, SAML/OIDC SSO, multi-node HA,
licensing, and a plugin system. v1.0 is a **single-node Compose** deploy with
**local accounts**.

Also still growing: fully scheduled deep discovery of every container/service on
each registered host, exporter bootstrap on new servers, and denser topology UX
when host count is very large (group / collapse / filter).

---

## Support & license

- Issues and discussion: this GitHub repository
- Releases: [github.com/Mukasa-Matthew/Thewton-SysAdmin/releases](https://github.com/Mukasa-Matthew/Thewton-SysAdmin/releases)

**License:** Proprietary — Thewton Technologies.
