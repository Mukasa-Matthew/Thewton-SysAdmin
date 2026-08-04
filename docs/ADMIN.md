# Thewton SysAdmin — administrator guide

## First-time setup

1. Install and start the stack ([INSTALL.md](../INSTALL.md)).
2. Open the dashboard — you are redirected to `/setup` until the wizard completes.
3. Create the organization and first Administrator account.
4. Optionally configure an AI provider (OpenAI-compatible or Ollama) during or after setup.
5. Sign in and add infrastructure.

Re-running setup after `wizardCompleted` is true is blocked; use normal admin flows.

## Production hardening

- Run `./scripts/install.sh --production` (or set secrets yourself).
- Set `NODE_ENV=production`, strong `JWT_SECRET` / `ENCRYPTION_KEY`, and a unique
  Postgres password.
- Set `ALERTMANAGER_WEBHOOK_TOKEN` and configure Alertmanager accordingly.
- Expose only the dashboard (behind TLS/reverse proxy) to end users.
- Restrict host firewall access to Postgres, Redis, Prometheus, Loki, and Alertmanager.
- Keep SSH keys scoped to least privilege on managed hosts.
- Review [SECURITY.md](SECURITY.md).

## Roles and permissions

Default roles are provisioned at setup. Permission keys include `servers.read`,
`servers.manage`, `automation.read`, `automation.execute`, `settings.manage`,
`audit.read`, and `users.manage`. On upgrade, the API syncs new catalog entries
onto system roles at boot.

Enterprise SSO (LDAP/SAML/OIDC) is deferred (roadmap Phase 9) — v1.0 uses local
accounts only.

## AI providers

Administrators manage providers under **AI Settings**:

- Store API keys encrypted at rest (`ENCRYPTION_KEY`).
- Mark a default provider; health/test endpoints verify connectivity.
- Explain-alert uses the orchestrator and writes incidents into Memory.

## Inventory

1. Generate or paste an SSH key under **SSH Keys**.
2. Add servers with hostname, SSH username, and key.
3. Run **Check** to capture OS metadata and reachability.
4. Organize with groups and tags as needed.

## Monitoring stack

Compose starts Prometheus, Alertmanager, node-exporter, cAdvisor, Loki, and
Promtail alongside the API and dashboard.

- Prometheus scrapes Thewton service discovery at `/metrics/sd`.
- Alerts POST to `/alerts/webhook` (protect with a token in production).
- Server metrics/logs pages query Prometheus and Loki through the API.

Tune thresholds via `.env` and rebuild Prometheus when scrape/alert build args
change.

## Topology and discovery

- **Docker:** from a server detail page, discover containers over SSH.
- **Proxmox:** add a discovery source with API token; run discovery to populate
  hypervisors and VMs.

## Automation operations

Operators with `automation.execute` can propose, approve, execute, and roll back.
Administrators should:

- Ensure target servers have SSH keys and appropriate sudo/systemd/docker rights.
- Prefer restart actions over `RUN_SCRIPT`.
- Audit outcomes via Automation logs and the audit log API (`audit.read`).

## Backup and restore (v1)

Compose named volumes hold Postgres, Redis, Prometheus, Alertmanager, and Loki
data. A practical backup is a volume snapshot or `pg_dump` of the `aina`
database plus a copy of `.env`. Full clustered HA and DR tooling are Phase 9.

## Upgrades

```sh
git pull
./scripts/start.sh
```

Migrations apply automatically on backend container start.
