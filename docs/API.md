# Thewton SysAdmin — HTTP API

Base URL when using the dashboard proxy: `/api` (for example
`http://localhost:3000/api`). Direct backend default: `http://localhost:8080`.

Unless marked **Public**, requests require:

```http
Authorization: Bearer <access_token>
```

Access tokens come from `POST /auth/login`. Refresh with `POST /auth/refresh`.

Permission keys are enforced with `@RequirePermissions` where listed.

## Health & setup

| Method | Path | Access |
|--------|------|--------|
| GET | `/health` | Public |
| GET | `/setup/status` | Public |
| POST | `/setup/complete` | Public (only while wizard incomplete) |

## Auth

| Method | Path | Access |
|--------|------|--------|
| POST | `/auth/login` | Public — body `{ identifier, password }` |
| POST | `/auth/refresh` | Public — body `{ refreshToken }` |
| POST | `/auth/logout` | JWT |
| GET | `/auth/me` | JWT |

## Audit

| Method | Path | Permission |
|--------|------|------------|
| GET | `/audit-logs` | `audit.read` |

## Inventory

| Method | Path | Permission |
|--------|------|------------|
| GET/POST | `/servers` | read / `servers.manage` |
| GET/PATCH/DELETE | `/servers/:id` | read / manage |
| POST | `/servers/:id/check` | `servers.manage` |
| GET/POST/DELETE | `/server-groups`, `/server-groups/:id` | read / manage |
| GET/POST/DELETE | `/tags`, `/tags/:id` | read / manage |
| GET/POST/DELETE | `/ssh-keys`, `/ssh-keys/:id` | read / manage |

## Topology & discovery

| Method | Path | Permission |
|--------|------|------------|
| GET | `/topology` | `servers.read` |
| POST | `/servers/:id/discover-docker` | `servers.manage` |
| GET/POST | `/discovery-sources` | read / manage |
| DELETE | `/discovery-sources/:id` | `servers.manage` |
| POST | `/discovery-sources/:id/run` | `servers.manage` |

## Monitoring

| Method | Path | Access |
|--------|------|--------|
| GET | `/metrics/sd` | Public (Prometheus HTTP SD) |
| GET | `/servers/:id/metrics` | `servers.read` |
| GET | `/servers/:id/logs` | `servers.read` |
| POST | `/alerts/webhook` | Public (+ optional `?token=`) |
| GET | `/alerts` | `servers.read` |

## AI

| Method | Path | Permission |
|--------|------|------------|
| GET/POST | `/ai/providers` | `settings.manage` |
| GET | `/ai/providers/health` | `settings.manage` |
| POST | `/ai/providers/test` | `settings.manage` |
| PATCH/DELETE | `/ai/providers/:id` | `settings.manage` |
| POST | `/ai/providers/:id/default` | `settings.manage` |
| POST | `/ai/explain/alert/:alertId` | `servers.read` |

## Memory

| Method | Path | Permission |
|--------|------|------------|
| GET | `/memory/incidents` | `servers.read` |
| GET | `/memory/incidents/:id` | `servers.read` |
| PATCH | `/memory/incidents/:id` | `servers.manage` |
| POST | `/memory/incidents/:id/approve` | `servers.manage` |
| GET/POST | `/memory/knowledge` | read / manage |
| GET | `/memory/patterns` | `servers.read` |
| GET | `/memory/timeline/:serverId` | `servers.read` |

## Automation

Every mutating automation call requires `automation.execute`. There is **no**
endpoint that executes without a prior approve transition to `APPROVED`.

| Method | Path | Permission |
|--------|------|------------|
| GET | `/automation/actions` | `automation.read` |
| GET | `/automation/actions/:id` | `automation.read` |
| GET | `/automation/actions/:id/logs` | `automation.read` |
| POST | `/automation/actions` | `automation.execute` — propose |
| POST | `/automation/actions/:id/approve` | `automation.execute` |
| POST | `/automation/actions/:id/reject` | `automation.execute` |
| POST | `/automation/actions/:id/execute` | `automation.execute` — only if `APPROVED` |
| POST | `/automation/actions/:id/rollback` | `automation.execute` — only if `SUCCEEDED` |

### Propose body

```json
{
  "serverId": "<uuid>",
  "incidentId": "<uuid optional>",
  "type": "RESTART_SERVICE",
  "params": { "unit": "nginx" },
  "title": "Restart nginx",
  "rationale": "optional"
}
```

`type` is one of `RESTART_SERVICE`, `RESTART_CONTAINER`, `RESTART_VM`, `RUN_SCRIPT`.

## Errors

JSON error responses use NestJS defaults (`statusCode`, `message`). Validation
failures return `400`; missing permissions return `403`; unknown IDs return `404`.
