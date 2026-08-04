import { useQuery } from '@tanstack/react-query'

import { api } from '@/lib/api'
import { LOGS_PAGE_SIZE, REFRESH_INTERVALS } from '@/lib/config'
import type { SeriesPoint } from '@/components/metric-chart'

export type MetricsRange = '15m' | '1h' | '6h' | '24h'

export interface ServerMetrics {
  range: string
  stepSec: number
  cpu: SeriesPoint[]
  memory: SeriesPoint[]
  disk: SeriesPoint[]
}

export interface LogLine {
  timestamp: number
  line: string
  labels: Record<string, string>
}

export interface AlertRecord {
  id: string
  name: string
  severity: string | null
  status: 'FIRING' | 'RESOLVED'
  startsAt: string
  endsAt: string | null
  summary: string | null
  description: string | null
  server: { id: string; name: string; hostname: string } | null
}

export function useServerMetrics(serverId: string, range: MetricsRange) {
  return useQuery({
    queryKey: ['server-metrics', serverId, range],
    queryFn: () => api<ServerMetrics>(`/servers/${serverId}/metrics?range=${range}`),
    refetchInterval: REFRESH_INTERVALS.metrics,
    retry: false,
  })
}

export function useServerLogs(serverId: string) {
  return useQuery({
    queryKey: ['server-logs', serverId],
    queryFn: () =>
      api<LogLine[]>(`/servers/${serverId}/logs?range=1h&limit=${LOGS_PAGE_SIZE}`),
    refetchInterval: REFRESH_INTERVALS.logs,
    retry: false,
  })
}

export function useAlerts(status?: 'FIRING' | 'RESOLVED') {
  return useQuery({
    queryKey: ['alerts', status ?? 'all'],
    queryFn: () => api<AlertRecord[]>(`/alerts${status ? `?status=${status}` : ''}`),
    refetchInterval: REFRESH_INTERVALS.alerts,
  })
}
