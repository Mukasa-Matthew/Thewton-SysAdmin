# AINA

[![CI](https://github.com/Mukasa-Matthew/Thewton-SysAdmin/actions/workflows/ci.yml/badge.svg)](https://github.com/Mukasa-Matthew/Thewton-SysAdmin/actions/workflows/ci.yml)

**Version 1.0.0** — AI-powered infrastructure intelligence for Thewton Technologies.

AINA helps operations teams monitor, diagnose, and remediate infrastructure with
an AI orchestrator backed by durable Memory — not a chat window over raw logs.

## Quick start

```sh
git clone https://github.com/Mukasa-Matthew/Thewton-SysAdmin.git aina
cd aina
./scripts/install.sh
./scripts/start.sh
```

Open [http://localhost:3000](http://localhost:3000) and complete the setup wizard.

No `.env` is required for local/demo use. For production secrets:

```sh
./scripts/install.sh --production
./scripts/start.sh
```

## Documentation

| Doc | Description |
|-----|-------------|
| [INSTALL.md](INSTALL.md) | Clone → install → wizard (Ubuntu-focused) |
| [docs/USER.md](docs/USER.md) | Day-to-day dashboard guide |
| [docs/ADMIN.md](docs/ADMIN.md) | Configuration and operations |
| [docs/API.md](docs/API.md) | HTTP API reference |
| [docs/SECURITY.md](docs/SECURITY.md) | Hardening checklist |
| [CHANGELOG.md](CHANGELOG.md) | Release notes |

## What is in 1.0

- Setup wizard, JWT auth, RBAC, audit log
- Server inventory, SSH keys, monitoring (Prometheus/Loki)
- Topology discovery (Docker, Proxmox)
- AI explain + Memory (incidents, knowledge, confidence)
- Approval-gated automation with rollback snapshots

Phase 9 enterprise features (LDAP/SAML, clustering, licensing) are not in this
tag — local accounts and single-node Compose are the supported deploy model.

## Development

```sh
pnpm install
pnpm run lint
pnpm run test
pnpm run build
```

## License

Proprietary — Thewton Technologies.
