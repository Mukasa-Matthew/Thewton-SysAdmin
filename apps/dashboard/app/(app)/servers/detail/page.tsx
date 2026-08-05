'use client'

import Link from 'next/link'
import { Suspense, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { Container, PlayCircle } from 'lucide-react'

import { ResourceGaugeCard } from '@/components/charts/resource-gauge'
import {
  ResourceMetricsChart,
  SingleMetricAreaChart,
} from '@/components/charts/resource-metrics-chart'
import { StatusBadge } from '@/components/status-badge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useLiveMetric, useLiveSeries } from '@/hooks/use-live-metrics'
import { api } from '@/lib/api'
import { REFRESH_INTERVALS } from '@/lib/config'
import type { Server as ApiServer } from '@/lib/inventory'
import { servers as mockServers } from '@/lib/mock-data'
import { useServerLogs, useServerMetrics, type MetricsRange } from '@/lib/monitoring'
import { cn } from '@/lib/utils'

const TABS = ['Overview', 'Metrics', 'Logs', 'Containers'] as const
const RANGES: MetricsRange[] = ['15m', '1h', '6h', '24h']

function formatSeriesTime(epochSec: number, range: MetricsRange): string {
  const d = new Date(epochSec * 1000)
  if (range === '15m' || range === '1h') {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  }
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function ServerDetailContent() {
  const searchParams = useSearchParams()
  const id = searchParams.get('id') ?? ''
  const [tab, setTab] = useState<(typeof TABS)[number]>('Overview')
  const [range, setRange] = useState<MetricsRange>('1h')

  const isMockId = id.startsWith('srv-')
  const { data: apiServer } = useQuery({
    queryKey: ['server', id],
    queryFn: () => api<ApiServer>(`/servers/${id}`),
    enabled: Boolean(id) && !isMockId,
    retry: 1,
  })

  const mock = mockServers.find((s) => s.id === id) ?? mockServers[0]
  const server = apiServer
    ? {
        id: apiServer.id,
        name: apiServer.name,
        hostname: apiServer.hostname,
        status: apiServer.status as 'REACHABLE' | 'UNREACHABLE',
        os: [apiServer.osName, apiServer.osVersion].filter(Boolean).join(' ') || 'Unknown OS',
        cpuPercent: mock?.cpuPercent ?? 42,
        ramPercent: mock?.ramPercent ?? 58,
        diskPercent: mock?.diskPercent ?? 47,
      }
    : mock

  const { data: metrics, isFetching: metricsLoading } = useServerMetrics(
    !isMockId && id ? id : '',
    range,
  )
  const { data: logs } = useServerLogs(!isMockId && id ? id : '')

  const hasLivePrometheus = Boolean(metrics?.cpu?.length)

  const liveCpu = useLiveMetric(server?.cpuPercent ?? 40, {
    variance: 6,
    intervalMs: REFRESH_INTERVALS.liveUi,
    enabled: Boolean(server) && !hasLivePrometheus,
  })
  const liveRam = useLiveMetric(server?.ramPercent ?? 55, {
    variance: 3,
    intervalMs: REFRESH_INTERVALS.liveUi,
    enabled: Boolean(server) && !hasLivePrometheus,
  })
  const liveDisk = useLiveMetric(server?.diskPercent ?? 50, {
    variance: 0.6,
    intervalMs: REFRESH_INTERVALS.liveUi,
    enabled: Boolean(server) && !hasLivePrometheus,
  })

  const liveSeries = useLiveSeries(
    {
      cpu: server?.cpuPercent ?? 40,
      ram: server?.ramPercent ?? 55,
      disk: server?.diskPercent ?? 50,
    },
    {
      maxPoints: 60,
      intervalMs: REFRESH_INTERVALS.liveUi,
      enabled: !hasLivePrometheus,
    },
  )

  const prometheusCombined = useMemo(() => {
    if (!metrics?.cpu?.length) return null
    const len = Math.max(metrics.cpu.length, metrics.memory?.length ?? 0, metrics.disk?.length ?? 0)
    return Array.from({ length: len }, (_, i) => {
      const cpu = metrics.cpu[i]?.v ?? 0
      const ram = metrics.memory?.[i]?.v ?? 0
      const disk = metrics.disk?.[i]?.v ?? 0
      const t = metrics.cpu[i]?.t ?? metrics.memory?.[i]?.t ?? metrics.disk?.[i]?.t ?? 0
      return {
        time: formatSeriesTime(t, range),
        cpu,
        ram,
        disk,
        load: Math.min(100, cpu * 0.9),
      }
    })
  }, [metrics, range])

  const combined = prometheusCombined ?? liveSeries

  const gaugeCpu = hasLivePrometheus
    ? (prometheusCombined?.[prometheusCombined.length - 1]?.cpu ?? server?.cpuPercent ?? 0)
    : liveCpu
  const gaugeRam = hasLivePrometheus
    ? (prometheusCombined?.[prometheusCombined.length - 1]?.ram ?? server?.ramPercent ?? 0)
    : liveRam
  const gaugeDisk = hasLivePrometheus
    ? (prometheusCombined?.[prometheusCombined.length - 1]?.disk ?? server?.diskPercent ?? 0)
    : liveDisk

  const cpuOnly = useMemo(
    () => combined.map((p) => ({ time: p.time, value: p.cpu })),
    [combined],
  )
  const ramOnly = useMemo(
    () => combined.map((p) => ({ time: p.time, value: p.ram })),
    [combined],
  )
  const diskOnly = useMemo(
    () => combined.map((p) => ({ time: p.time, value: p.disk })),
    [combined],
  )

  const logLines = useMemo(() => {
    if (logs && logs.length > 0) {
      return logs.map((l) => `[${new Date(l.timestamp).toLocaleTimeString()}] ${l.line}`)
    }
    return [
      '[15:42:01] INFO  sshd: Accepted publickey for deploy from 10.0.0.5',
      '[15:41:58] WARN  nginx: upstream timed out (110)',
      '[15:41:45] INFO  systemd: Started Daily apt download activities',
      '[15:40:12] ERROR redis-server: OOM command not allowed',
      '[15:39:33] INFO  node_exporter: Listening on :9100',
      '[15:38:01] INFO  dockerd: container start nginx-proxy',
      '[15:37:22] WARN  kernel: TCP: request_sock_TCP: Possible SYN flooding',
    ]
  }, [logs])

  if (!server) {
    return <p className="text-sm text-muted-foreground">Server not found.</p>
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">{server.name}</h1>
            <StatusBadge status={server.status} />
            <Badge variant="secondary">{server.os}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{server.hostname}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href={`/automation/?propose=1&serverId=${server.id}`}>
              <PlayCircle className="size-4" />
              Propose restart
            </Link>
          </Button>
          <Button variant="outline" size="sm" disabled={isMockId}>
            <Container className="size-4" />
            Discover containers
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/servers/">Back</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <ResourceGaugeCard label="CPU" value={gaugeCpu} size={120} live />
        <ResourceGaugeCard label="Memory" value={gaugeRam} size={120} live />
        <ResourceGaugeCard label="Disk" value={gaugeDisk} size={120} live />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex w-fit rounded-lg border border-border">
          {TABS.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setTab(value)}
              className={cn(
                'px-3 py-1.5 text-xs font-medium transition-colors',
                tab === value
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {value}
            </button>
          ))}
        </div>

        {tab === 'Overview' || tab === 'Metrics' ? (
          <div className="flex items-center gap-1 rounded-lg border border-border p-0.5">
            {RANGES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={cn(
                  'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                  range === r
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {r}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {tab === 'Overview' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Resource trends {hasLivePrometheus ? `(${range})` : '(live stream)'}
              </CardTitle>
              <CardDescription>
                {metricsLoading
                  ? 'Refreshing Prometheus series…'
                  : hasLivePrometheus
                    ? 'Live metrics from Prometheus (poll every 2s)'
                    : 'Streaming every 5 seconds — Netdata-style sliding window'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ResourceMetricsChart data={combined} height={320} />
            </CardContent>
          </Card>
        </div>
      ) : null}

      {tab === 'Metrics' ? (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Combined resources {hasLivePrometheus ? `(${range})` : '(live)'}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResourceMetricsChart data={combined} height={300} />
            </CardContent>
          </Card>
          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">CPU</CardTitle>
              </CardHeader>
              <CardContent>
                <SingleMetricAreaChart data={cpuOnly} label="CPU" color="#0F5D6B" height={200} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Memory</CardTitle>
              </CardHeader>
              <CardContent>
                <SingleMetricAreaChart data={ramOnly} label="Memory" color="#456B84" height={200} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Disk</CardTitle>
              </CardHeader>
              <CardContent>
                <SingleMetricAreaChart data={diskOnly} label="Disk" color="#F59E0B" height={200} />
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}

      {tab === 'Logs' ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Live logs</CardTitle>
            <CardDescription>Recent lines from Loki when available</CardDescription>
          </CardHeader>
          <CardContent>
            <pre className="max-h-96 overflow-auto rounded-lg bg-[#0F172A] p-4 font-mono text-xs leading-relaxed text-emerald-100">
              {logLines.join('\n')}
            </pre>
          </CardContent>
        </Card>
      ) : null}

      {tab === 'Containers' ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            Run Discover containers from a live server with SSH credentials to populate this view.
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}

export default function ServerDetailPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading server…</p>}>
      <ServerDetailContent />
    </Suspense>
  )
}
