# Thewton SysAdmin — user guide

This guide is for operators who use the Thewton dashboard after an administrator
has completed the setup wizard.

## Sign in

Open the dashboard URL (default `http://localhost:3000`). Sign in with the
username/email and password created during setup (or provided by your admin).

Your role controls what you can do:

| Role | Typical access |
|------|----------------|
| Viewer | Read inventory, metrics, alerts, memory, automation history |
| Operator | Manage infrastructure, approve/execute automation, read audit |
| Administrator | Full access including AI provider settings |

## Overview

The home overview summarizes the estate. Use the top navigation for each area.

## Servers

- Browse hosts, open a server for metrics, logs, OS metadata, and status.
- From a server detail page you can discover Docker containers (if permitted)
  and propose a remediation action (restart service/container).

## Topology

Shows how servers, VMs, and containers relate after discovery runs. Docker
discovery is initiated from a server; Proxmox sources are managed by admins.

## Alerts

Open alerts fired by Prometheus/Alertmanager. Use **Explain** (when AI is
configured) to get a diagnosis that is stored as an incident in Memory.

## Memory

Institutional history for the platform:

- **Incidents** — past diagnoses with confidence evidence
- **Patterns** — recurring alert fingerprints
- **Knowledge** — approved fixes and notes
- **Timeline** — per-server history

From an open incident you can **Propose remediation** (still requires a later
human approve + execute on the Automation page).

## Automation

Approval-gated remediation only — there is no auto-run path in v1.

1. **Propose** an action (restart service/container/VM or a sandboxed script)
2. Another (or the same) operator **Approves** or **Rejects**
3. **Execute** runs over SSH (or Proxmox API for VMs with a node)
4. On success, **Rollback** restores the pre-execution snapshot when possible

Pending approvals are highlighted in the list. Execution logs and snapshots
appear on the action detail view.

## SSH Keys

Manage public keys used for agentless SSH checks and automation. Private keys
never leave the server encrypted store and are never shown in the UI.

## Tips

- Prefer linking remediations to incidents so Memory stays connected to actions.
- `RUN_SCRIPT` actions cannot be rolled back automatically.
- If metrics or logs are empty, ask an admin to confirm exporters and Loki are up
  (see [ADMIN.md](ADMIN.md)).
