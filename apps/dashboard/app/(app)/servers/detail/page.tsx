'use client'

import Link from 'next/link'
import { Suspense, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { Container, PlayCircle } from 'lucide-react'

import { ResourceGaugeCard } from '@/components/charts/resource-gauge'
import { Sparkline } from '@/components/charts/sparkline'
import { StatusBadge } from '@/components/status-badge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { api } from '@/lib/api'
import type { Server as ApiServer } from '@/lib/inventory'
import { resourceTrend, servers as mockServers } from '@/lib/mock-data'
import { useServerLogs, useServerMetrics, type MetricsRange } from '@/lib/monitoring'
import { cn } from '@/lib/utils'

const TABS = ['Overview', 'Metrics', 'Logs', 'Containers'] as const

function ServerDetailContent() {
  const searchParams = useSearchParams()
  const id = searchParams.get('id') ?? ''
  const [tab, setTab] = useState<(typeof TABS)[number]>('Overview')
  const [range] = useState<MetricsRange>('1h')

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

  const { data: metrics } = useServerMetrics(!isMockId && id ? id : '', range)
  const { data: logs } = useServerLogs(!isMockId && id ? id : '')

  const cpuSeries = useMemo(() => {
    if (metrics?.cpu?.length) {
      return metrics.cpu.map((p) => ({
        t: new Date(p.t * 1000).toISOString(),
        value: p.v,
      }))
    }
    return resourceTrend.cpu
  }, [metrics])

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
        <ResourceGaugeCard label="CPU" value={server.cpuPercent} />
        <ResourceGaugeCard label="Memory" value={server.ramPercent} />
        <ResourceGaugeCard label="Disk" value={server.diskPercent} />
      </div>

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
        <Card>
          <CardHeader>
            <CardTitle className="text-base">CPU trend</CardTitle>
          </CardHeader>
          <CardContent>
            <Sparkline data={cpuSeries} className="h-24 w-full" color="#0F5D6B" height={96} />
          </CardContent>
        </Card>
      ) : null}

      {tab === 'Logs' ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Live logs</CardTitle>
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
