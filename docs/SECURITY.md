# Security posture (v1.0)

This document summarizes the v1.0 security review for **Thewton SysAdmin** prior
to the `1.0.0` release. It is an engineering review of the shipped design — not a
substitute for a third-party penetration test in regulated environments.

## Trust model

- The application is the system of record; LLMs are reasoning engines only.
- Secrets (JWT signing key, field encryption key, AI provider keys, SSH private
  keys, Proxmox tokens) are never returned by list/detail APIs.
- Production boot fails closed if `JWT_SECRET` or `ENCRYPTION_KEY` are still
  development placeholders.

## Authentication & authorization

- Passwords: Argon2id.
- Access JWT (~15m) + rotating refresh tokens; refresh reuse is rejected.
- RBAC permission guards on domain routes.
- Setup wizard endpoints are public only until `wizardCompleted` is set.

**Deferred (Phase 9):** LDAP/AD, SAML/OIDC SSO, multi-tenant isolation beyond
single-org deployment, licensing.

## Public surfaces to protect

| Endpoint | Risk if exposed | Mitigation |
|----------|-----------------|------------|
| `POST /setup/complete` | Account takeover before wizard finishes | Complete wizard immediately; do not publish unfinished installs |
| `POST /auth/login` | Credential stuffing | Strong admin password; rate-limit at reverse proxy |
| `GET /metrics/sd` | Inventory disclosure | Keep Prometheus on private network |
| `POST /alerts/webhook` | Alert injection | Set `ALERTMANAGER_WEBHOOK_TOKEN` |
| `GET /health` | Low | Safe for load balancers |

## Automation safety

- No autonomous remediation path in v1.
- Explicit approve step required before execute.
- `RUN_SCRIPT` rejects shell metacharacters, multi-line input, and non-allowlisted
  binaries; length capped by `AUTOMATION_SCRIPT_MAX_CHARS`.
- Execution and rollback are audited (`automation.*` audit actions).

## Data protection

- SSH private keys and AI credentials encrypted with `ENCRYPTION_KEY` (AES via
  app crypto module).
- Prefer TLS termination in front of the dashboard for any network beyond
  localhost.
- Database and Redis should not be published to untrusted networks.

## Hardening checklist (operators)

- [ ] `./scripts/install.sh --production` (or equivalent secrets)
- [ ] `NODE_ENV=production`
- [ ] Unique Postgres password reflected in `DATABASE_URL`
- [ ] `ALERTMANAGER_WEBHOOK_TOKEN` set
- [ ] Firewall: only dashboard (and SSH to the host) public
- [ ] TLS reverse proxy in front of port 3000
- [ ] Strong Administrator password rotated from any demo value
- [ ] Regular `git pull` + `./scripts/start.sh` for security fixes

## Review findings addressed in 1.0 packaging

1. Documented public webhook/SD exposure and recommended token + network controls.
2. Added compose healthchecks so unhealthy API instances are not silently served.
3. Clarified production refusal of insecure secrets in INSTALL.md.
4. Provided load smoke script for availability checks after deploy.

Residual risks (accept for v1.0, track for later): no built-in login rate limit,
no SSO, Prometheus/Loki ports published by default compose for convenience,
backup/DR tooling not automated.
