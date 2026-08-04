import { useState } from 'react'
import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useAlerts } from '@/lib/monitoring'

type Filter = 'FIRING' | 'RESOLVED' | 'ALL'

function SeverityBadge({ severity }: { severity: string | null }) {
  const styles =
    severity === 'critical'
      ? 'bg-red-100 text-red-800'
      : severity === 'warning'
        ? 'bg-amber-100 text-amber-800'
        : 'bg-slate-100 text-slate-600'

  return <Badge className={styles}>{severity ?? 'info'}</Badge>
}

export default function AlertsPage() {
  const [filter, setFilter] = useState<Filter>('FIRING')
  const { data: alerts, isLoading } = useAlerts(filter === 'ALL' ? undefined : filter)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Alerts</h2>
          <p className="text-sm text-muted-foreground">
            Raised by Prometheus alert rules and delivered through Alertmanager.
          </p>
        </div>
        <div className="flex rounded-md border">
          {(['FIRING', 'RESOLVED', 'ALL'] as Filter[]).map((value) => (
            <button
              key={value}
              onClick={() => setFilter(value)}
              className={
                value === filter
                  ? 'bg-secondary px-3 py-1.5 text-xs font-medium'
                  : 'px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground'
              }
            >
              {value.charAt(0) + value.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Alert</TableHead>
              <TableHead>Severity</TableHead>
              <TableHead>Server</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Started</TableHead>
              <TableHead>Summary</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                  Loading alerts…
                </TableCell>
              </TableRow>
            ) : alerts && alerts.length > 0 ? (
              alerts.map((alert) => (
                <TableRow key={alert.id}>
                  <TableCell className="font-medium">{alert.name}</TableCell>
                  <TableCell>
                    <SeverityBadge severity={alert.severity} />
                  </TableCell>
                  <TableCell>
                    {alert.server ? (
                      <Link to={`/servers/${alert.server.id}`} className="text-indigo-600 hover:underline">
                        {alert.server.name}
                      </Link>
                    ) : (
                      '—'
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge
                      className={
                        alert.status === 'FIRING'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }
                    >
                      {alert.status.toLowerCase()}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {new Date(alert.startsAt).toLocaleString()}
                  </TableCell>
                  <TableCell className="max-w-md text-muted-foreground">
                    {alert.summary ?? '—'}
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                  No {filter === 'ALL' ? '' : filter.toLowerCase()} alerts.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
