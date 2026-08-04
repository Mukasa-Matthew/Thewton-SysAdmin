/**
 * Single place for client-side settings. Defaults suit the bundled nginx
 * deployment; each value can be overridden at build time with the matching
 * VITE_* variable (see apps/dashboard/Dockerfile).
 */
function readInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api'

/** How often each view re-fetches from the API, in milliseconds. */
export const REFRESH_INTERVALS = {
  metrics: readInt(import.meta.env.VITE_METRICS_REFRESH_MS, 15_000),
  logs: readInt(import.meta.env.VITE_LOGS_REFRESH_MS, 10_000),
  alerts: readInt(import.meta.env.VITE_ALERTS_REFRESH_MS, 15_000),
  topology: readInt(import.meta.env.VITE_TOPOLOGY_REFRESH_MS, 30_000),
  server: readInt(import.meta.env.VITE_SERVER_REFRESH_MS, 30_000),
} as const

/** Log lines requested per fetch on the server detail page. */
export const LOGS_PAGE_SIZE = readInt(import.meta.env.VITE_LOGS_PAGE_SIZE, 100)
