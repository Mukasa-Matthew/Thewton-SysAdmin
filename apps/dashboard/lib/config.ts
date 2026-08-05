function readInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? '/api'

export const REFRESH_INTERVALS = {
  /** Netdata-like poll when live Prometheus series are available. */
  metrics: readInt(process.env.NEXT_PUBLIC_METRICS_REFRESH_MS, 2_000),
  logs: readInt(process.env.NEXT_PUBLIC_LOGS_REFRESH_MS, 10_000),
  alerts: readInt(process.env.NEXT_PUBLIC_ALERTS_REFRESH_MS, 15_000),
  topology: readInt(process.env.NEXT_PUBLIC_TOPOLOGY_REFRESH_MS, 30_000),
  server: readInt(process.env.NEXT_PUBLIC_SERVER_REFRESH_MS, 30_000),
  /** Client-side gauge / chart tick rate (demo + hybrid live). */
  liveUi: readInt(process.env.NEXT_PUBLIC_LIVE_UI_MS, 5_000),
} as const

export const LOGS_PAGE_SIZE = readInt(process.env.NEXT_PUBLIC_LOGS_PAGE_SIZE, 100)
