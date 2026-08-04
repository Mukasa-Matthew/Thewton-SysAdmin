# Changelog

## Unreleased

- Product brand renamed from AINA to **Thewton** / **Thewton SysAdmin** (user-facing).
  Internal package names (`@aina/*`) and env prefixes (`AINA_*`) remain for compatibility.

## 1.0.0 — 2026-08-04

First production-oriented release of **Thewton SysAdmin** (Phases 1–8 + packaging).
Enterprise identity/HA features (roadmap Phase 9) are intentionally deferred.

### Added

- Moodle-style install path: `scripts/install.sh`, `scripts/start.sh`, `scripts/stop.sh`
- User, administrator, API, and security documentation under `docs/`
- Load smoke test: `scripts/load-test.sh`
- Compose healthchecks for backend and dashboard
- Approval-gated automation (Phase 8)
- AI Memory with hybrid retrieval and confidence (Phase 7)
- AI Orchestrator with bring-your-own providers (Phase 6)
- Topology discovery (Docker + Proxmox) (Phase 5)
- Monitoring stack integration (Phase 4)
- Infrastructure inventory and SSH keys (Phase 3)
- Auth, RBAC, audit log, setup wizard (Phase 2)
- Monorepo foundation, Compose stack, CI (Phase 1)

### Security

- Production boot rejects development JWT/encryption placeholders
- Automation requires explicit human approval before execute
- Sandboxed `RUN_SCRIPT` commands (allowlist + metacharacter rejection)
