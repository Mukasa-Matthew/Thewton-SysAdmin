'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Activity, AlertTriangle, Server, Wifi, WifiOff } from 'lucide-react'

import { AlertsSeverityPie } from '@/components/charts/alerts-severity-pie'
import { EstateHealthChart } from '@/components/charts/estate-health-chart'
import { ResourceGaugeCard } from '@/components/charts/resource-gauge'
import { MetricCard } from '@/components/metric-card'
import { StatusBadge } from '@/components/status-badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { api } from '@/lib/api'
import type { Server as ApiServer } from '@/lib/inventory'
import {
  alertsBySeverity,
  estateHealthSeries,
  firingAlertCount,
  reachableCount,
  recentActivity,
  servers as mockServers,
  topAlertingServers,
  unreachableCount,
} from '@/lib/mock-data'
import type { AlertRecord } from '@/lib/monitoring'

const fadeUp = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
}

export default function OverviewPage() {
  const { data: apiServers } = useQuery({
    queryKey: ['servers'],
    queryFn: () => api<ApiServer[]>('/servers'),
    retry: 1,
  })

  const { data: firingAlerts } = useQuery({
    queryKey: ['alerts', 'FIRING'],
    queryFn: () => api<AlertRecord[]>('/alerts?status=FIRING'),
    retry: 1,
  })

  const mockList = mockServers
  const serverList = apiServers && apiServers.length > 0 ? apiServers : mockList
  const totalServers = serverList.length
  const reachable =
    apiServers && apiServers.length > 0
      ? apiServers.filter((s) => s.status === 'REACHABLE').length
      : reachableCount
  const unreachable =
    apiServers && apiServers.length > 0
      ? apiServers.filter((s) => s.status === 'UNREACHABLE').length
      : unreachableCount
  const firing = firingAlerts?.length ?? firingAlertCount

  const avgCpu =
    mockList.reduce((sum, s) => sum + s.cpuPercent, 0) / Math.max(mockList.length, 1)
  const avgRam =
    mockList.reduce((sum, s) => sum + s.ramPercent, 0) / Math.max(mockList.length, 1)
  const avgDisk =
    mockList.reduce((sum, s) => sum + s.diskPercent, 0) / Math.max(mockList.length, 1)

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Overview</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Command center for your estate
        </p>
      </div>

      <motion.div
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
        initial="initial"
        animate="animate"
        transition={{ staggerChildren: 0.05 }}
      >
        {[
          <MetricCard key="s" title="Total Servers" value={totalServers} icon={Server} />,
          <MetricCard
            key="r"
            title="Reachable"
            value={reachable}
            icon={Wifi}
            accentClassName="text-success"
          />,
          <MetricCard
            key="u"
            title="Unreachable"
            value={unreachable}
            icon={WifiOff}
            accentClassName="text-danger"
          />,
          <MetricCard
            key="a"
            title="Firing Alerts"
            value={firing}
            icon={AlertTriangle}
            accentClassName="text-warning"
          />,
        ].map((card, i) => (
          <motion.div key={i} variants={fadeUp} transition={{ duration: 0.35 }}>
            {card}
          </motion.div>
        ))}
      </motion.div>

      <div>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Estate resources
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <ResourceGaugeCard label="CPU" value={avgCpu} />
          <ResourceGaugeCard label="Memory" value={avgRam} />
          <ResourceGaugeCard label="Disk" value={avgDisk} />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Estate health (24h)</CardTitle>
          </CardHeader>
          <CardContent>
            <EstateHealthChart data={estateHealthSeries} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Alerts by severity</CardTitle>
          </CardHeader>
          <CardContent>
            <AlertsSeverityPie data={alertsBySeverity} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top alerting servers</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Server</TableHead>
                  <TableHead>Alerts</TableHead>
                  <TableHead>Severity</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topAlertingServers.map((row) => (
                  <TableRow key={row.serverId}>
                    <TableCell className="font-medium">
                      <Link
                        href={`/servers/detail/?id=${row.serverId}`}
                        className="text-primary hover:underline"
                      >
                        {row.serverName}
                      </Link>
                    </TableCell>
                    <TableCell>{row.alertCount}</TableCell>
                    <TableCell>
                      <StatusBadge status={row.highestSeverity} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-2">
            <Activity className="size-4 text-primary" />
            <CardTitle className="text-base">System activity</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-4">
              {recentActivity.map((item) => (
                <li key={item.id} className="flex gap-3 text-sm">
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {new Date(item.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  <div className="min-w-0">
                    <p className="font-medium text-foreground">
                      {item.actor}{' '}
                      <span className="font-normal text-muted-foreground">{item.action}</span>{' '}
                      {item.target}
                    </p>
                    {item.detail ? (
                      <p className="text-xs text-muted-foreground">{item.detail}</p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
