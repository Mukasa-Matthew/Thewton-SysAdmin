import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'

import { MetricChart } from '@/components/metric-chart'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { api, ApiError, hasPermission } from '@/lib/api'
import { REFRESH_INTERVALS } from '@/lib/config'
import type { Server } from '@/lib/inventory'
import { useServerLogs, useServerMetrics, type MetricsRange } from '@/lib/monitoring'
import { useDiscoverDocker } from '@/lib/topology'
import { ProposeRemediationButton } from '@/pages/automation'

const RANGES: MetricsRange[] = ['15m', '1h', '6h', '24h']

function LogsPanel({ serverId }: { serverId: string }) {
  const { data: logs, error } = useServerLogs(serverId)

  return (
    <div className="rounded-lg border">
      <div className="border-b px-4 py-2">
        <h3 className="text-sm font-medium">Recent logs</h3>
        <p className="text-xs text-muted-foreground">Last hour via Loki, refreshed every 10s</p>
      </div>
      <div className="max-h-96 overflow-y-auto p-2 font-mono text-xs">
        {error instanceof ApiError ? (
          <p className="p-2 text-muted-foreground">
            Logs unavailable: {error.message}
          </p>
        ) : logs && logs.length > 0 ? (
          logs.map((log, index) => (
            <div key={`${log.timestamp}-${index}`} className="flex gap-3 px-2 py-0.5 hover:bg-secondary/50">
              <span className="shrink-0 text-muted-foreground">
                {new Date(log.timestamp).toLocaleTimeString()}
              </span>
              <span className="whitespace-pre-wrap break-all">{log.line}</span>
            </div>
          ))
        ) : (
          <p className="p-2 text-muted-foreground">No log lines for this server in the last hour.</p>
        )}
      </div>
    </div>
  )
}

export default function ServerDetailPage() {
  const { id = '' } = useParams()
  const [range, setRange] = useState<MetricsRange>('1h')
  const [discoverMessage, setDiscoverMessage] = useState<string | null>(null)

  const { data: server } = useQuery({
    queryKey: ['server', id],
    queryFn: () => api<Server>(`/servers/${id}`),
    refetchInterval: REFRESH_INTERVALS.server,
  })
  const { data: metrics, error: metricsError } = useServerMetrics(id, range)
  const discoverDocker = useDiscoverDocker()
  const canDiscover = hasPermission('servers.manage') && !!server?.sshKeyId && !!server?.sshUsername
  const canAutomate = hasPermission('automation.execute')

  const runDiscovery = () => {
    setDiscoverMessage(null)
    discoverDocker.mutate(id, {
      onSuccess: (result) =>
        setDiscoverMessage(
          `Discovered ${result.discovered} container(s). See the Topology page for the graph.`,
        ),
      onError: (error) =>
        setDiscoverMessage(error instanceof Error ? error.message : 'Discovery failed'),
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-semibold tracking-tight">{server?.name ?? '…'}</h2>
            {server ? (
              <Badge
                className={
                  server.status === 'REACHABLE'
                    ? 'bg-emerald-100 text-emerald-800'
                    : server.status === 'UNREACHABLE'
                      ? 'bg-red-100 text-red-800'
                      : 'bg-slate-100 text-slate-600'
                }
              >
                {server.status.toLowerCase()}
              </Badge>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {server
              ? [
                  server.hostname,
                  server.osName ? `${server.osName} ${server.osVersion ?? ''}`.trim() : null,
                  server.kernel,
                  server.arch,
                ]
                  .filter(Boolean)
                  .join(' · ')
              : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-md border">
            {RANGES.map((value) => (
              <button
                key={value}
                onClick={() => setRange(value)}
                className={
                  value === range
                    ? 'bg-secondary px-3 py-1.5 text-xs font-medium'
                    : 'px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground'
                }
              >
                {value}
              </button>
            ))}
          </div>
          {canDiscover ? (
            <Button variant="outline" size="sm" disabled={discoverDocker.isPending} onClick={runDiscovery}>
              {discoverDocker.isPending ? 'Discovering…' : 'Discover containers'}
            </Button>
          ) : null}
          {canAutomate && id ? (
            <ProposeRemediationButton
              serverId={id}
              triggerLabel="Propose restart"
            />
          ) : null}
          {id ? (
            <Button variant="outline" size="sm" asChild>
              <Link to={`/memory?tab=timeline&serverId=${id}`}>View timeline</Link>
            </Button>
          ) : null}
          <Button variant="outline" size="sm" asChild>
            <Link to="/servers">Back to servers</Link>
          </Button>
        </div>
      </div>

      {discoverMessage ? (
        <Alert>
          <AlertDescription>{discoverMessage}</AlertDescription>
        </Alert>
      ) : null}

      {metricsError instanceof ApiError ? (
        <Alert>
          <AlertDescription>
            Metrics unavailable: {metricsError.message}. Check that the monitoring stack is running
            and node exporter is reachable at{' '}
            <code>
              {server?.hostname}:{server?.nodeExporterPort ?? 9100}
            </code>
            .
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <MetricChart title="CPU usage" color="#6366f1" points={metrics?.cpu} />
        <MetricChart title="Memory usage" color="#0ea5e9" points={metrics?.memory} />
        <MetricChart title="Disk usage" color="#f59e0b" points={metrics?.disk} />
      </div>

      <LogsPanel serverId={id} />
    </div>
  )
}
