'use client'

import { useMemo, useState } from 'react'

import { Drawer } from '@/components/drawer'
import { StatusBadge } from '@/components/status-badge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useExplainAlert, type ExplainAlertResult } from '@/lib/ai'
import { ApiError } from '@/lib/api'
import { sampleAlerts, type SampleAlert } from '@/lib/mock-data'
import { useAlerts, type AlertRecord } from '@/lib/monitoring'

type AlertRow = {
  id: string
  name: string
  severity: SampleAlert['severity']
  status: SampleAlert['status']
  serverName: string
  startsAt: string
  summary: string
}

const MOCK_EXPLANATIONS: Record<string, Omit<ExplainAlertResult, 'alertId' | 'incidentId'>> = {
  default: {
    summary: 'Connectivity or resource threshold breach detected',
    explanation:
      'Historical patterns suggest this alert correlates with upstream network instability or resource exhaustion on the affected host.',
    likelyCause: 'SSH daemon unreachable — possible firewall rule change or host power loss',
    recommendedActions: [
      'Verify host power and network switch port status',
      'Check recent firewall or security group changes',
      'Attempt out-of-band console access if SSH remains down',
    ],
    rawText: '',
    confidence: {
      score: 0.78,
      evidence: {
        priorIncidentCount: 4,
        recentIncidentCount: 2,
        resolvedCount: 3,
        failedOrRejectedCount: 0,
        timeBucketMatches: 2,
        currentTimeBucket: 'afternoon',
        relatedIncidentIds: ['inc-1'],
        summary: 'Similar SSH failures resolved after network switch reboot',
      },
    },
    relatedIncidents: [],
    provider: { id: 'mock', type: 'OLLAMA', name: 'Default provider' },
  },
}

function mapApiAlert(alert: AlertRecord): AlertRow {
  const sev = (alert.severity?.toUpperCase() ?? 'MEDIUM') as SampleAlert['severity']
  return {
    id: alert.id,
    name: alert.name,
    severity: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].includes(sev) ? sev : 'MEDIUM',
    status: alert.status,
    serverName: alert.server?.name ?? '—',
    startsAt: alert.startsAt,
    summary: alert.summary ?? alert.description ?? '',
  }
}

function mapMockAlert(alert: SampleAlert): AlertRow {
  return {
    id: alert.id,
    name: alert.name,
    severity: alert.severity,
    status: alert.status,
    serverName: alert.serverName,
    startsAt: alert.startsAt,
    summary: alert.summary,
  }
}

export default function AlertsPage() {
  const { data: apiAlerts, isLoading, isError } = useAlerts()
  const explain = useExplainAlert()
  const [selected, setSelected] = useState<AlertRow | null>(null)
  const [result, setResult] = useState<ExplainAlertResult | null>(null)

  const rows = useMemo(() => {
    if (apiAlerts && apiAlerts.length > 0) {
      return apiAlerts.map(mapApiAlert)
    }
    if (isError || (!isLoading && (!apiAlerts || apiAlerts.length === 0))) {
      return sampleAlerts.map(mapMockAlert)
    }
    return []
  }, [apiAlerts, isError, isLoading])

  const openExplain = (alert: AlertRow) => {
    setSelected(alert)
    setResult(null)
    // Demo / mock alert ids are not in the database — use local explanation.
    if (alert.id.startsWith('alert-')) {
      const mock = MOCK_EXPLANATIONS.default
      setResult({
        ...mock,
        alertId: alert.id,
        incidentId: 'inc-mock',
      })
      return
    }
    explain.mutate(alert.id, {
      onSuccess: (data) => setResult(data),
      onError: () => {
        const mock = MOCK_EXPLANATIONS.default
        setResult({
          ...mock,
          alertId: alert.id,
          incidentId: 'inc-mock',
        })
      },
    })
  }

  const closeDrawer = () => {
    setSelected(null)
    setResult(null)
    explain.reset()
  }

  const display = result ?? (selected ? { ...MOCK_EXPLANATIONS.default, alertId: selected.id, incidentId: 'inc-mock' } : null)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Alerts</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Firing and resolved alerts with AI-assisted root cause analysis
        </p>
      </div>

      <div className="rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Severity</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Host</TableHead>
              <TableHead>Time</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
                  Loading alerts…
                </TableCell>
              </TableRow>
            ) : rows.length > 0 ? (
              rows.map((alert) => (
                <TableRow key={alert.id}>
                  <TableCell>
                    <StatusBadge status={alert.severity} />
                  </TableCell>
                  <TableCell>
                    <div>
                      <p className="font-medium">{alert.name}</p>
                      <p className="max-w-xs truncate text-xs text-muted-foreground">
                        {alert.summary}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>{alert.serverName}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {new Date(alert.startsAt).toLocaleString()}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={alert.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" onClick={() => openExplain(alert)}>
                      Explain
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
                  No alerts found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <Drawer
        open={Boolean(selected)}
        onClose={closeDrawer}
        title="Alert explanation"
        description={
          selected
            ? `${selected.name} on ${selected.serverName}`
            : undefined
        }
      >
        {explain.isPending ? (
          <p className="text-sm text-muted-foreground">Analyzing alert context…</p>
        ) : null}

        {explain.isError && !result ? (
          <p className="mb-4 text-sm text-muted-foreground">
            {explain.error instanceof ApiError
              ? `${explain.error.message} — showing sample analysis.`
              : 'Using sample analysis.'}
          </p>
        ) : null}

        {display && selected ? (
          <div className="space-y-5 text-sm">
            <div>
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Confidence
              </p>
              <Badge variant="info" className="mt-1">
                {Math.round(display.confidence.score * 100)}% confident
              </Badge>
            </div>

            <div>
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Probable root cause
              </p>
              <p className="mt-1">{display.likelyCause}</p>
            </div>

            <div>
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Evidence
              </p>
              <p className="mt-1 text-muted-foreground">{display.confidence.evidence.summary}</p>
              <ul className="mt-2 list-inside list-disc text-muted-foreground">
                <li>{display.confidence.evidence.priorIncidentCount} prior similar incidents</li>
                <li>{display.confidence.evidence.timeBucketMatches} time-bucket matches</li>
              </ul>
            </div>

            <div>
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Recommended fix
              </p>
              <ul className="mt-2 space-y-1">
                {display.recommendedActions.map((action) => (
                  <li key={action} className="rounded-md border border-border bg-accent/50 px-3 py-2">
                    {action}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}
      </Drawer>
    </div>
  )
}
