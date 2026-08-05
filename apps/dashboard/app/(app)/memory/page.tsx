'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'

import { Drawer } from '@/components/drawer'
import { StatusBadge } from '@/components/status-badge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useIncidents, type IncidentRecord } from '@/lib/memory'
import { sampleIncidents, type SampleIncident } from '@/lib/mock-data'
import { cn } from '@/lib/utils'

const TABS = ['Incidents', 'Patterns', 'Knowledge', 'Timeline'] as const

type IncidentRow = {
  id: string
  alertType: string
  severity: SampleIncident['severity']
  status: string
  serverName: string
  openedAt: string
  summary: string
  rootCause?: string
  confidence?: number
}

const MOCK_PATTERNS = [
  {
    id: 'pat-1',
    alertType: 'SSHUnreachable',
    count: 6,
    lastSeen: '2026-08-04T14:58:00Z',
    server: 'db-01',
  },
  {
    id: 'pat-2',
    alertType: 'HighCPUUsage',
    count: 4,
    lastSeen: '2026-08-04T15:10:00Z',
    server: 'worker-03',
  },
]

const MOCK_KNOWLEDGE = [
  {
    id: 'kb-1',
    title: 'Database host SSH failures after switch maintenance',
    body: 'When core-sw-01 is rebooted, db-01 may lose connectivity for 2–3 minutes.',
    alertType: 'SSHUnreachable',
  },
  {
    id: 'kb-2',
    title: 'Worker CPU spikes during batch imports',
    body: 'Scheduled CSV imports at 15:00 UTC routinely push worker CPU above 85%.',
    alertType: 'HighCPUUsage',
  },
]

const MOCK_TIMELINE = [
  { id: 'tl-1', at: '2026-08-04T15:38:00Z', title: 'Proposed container restart', detail: 'worker-03' },
  { id: 'tl-2', at: '2026-08-04T15:12:00Z', title: 'Alert fired: SSHUnreachable', detail: 'db-01' },
  { id: 'tl-3', at: '2026-08-04T14:55:00Z', title: 'Incident resolved', detail: 'api-01 memory spike' },
]

function mapIncident(inc: IncidentRecord | SampleIncident): IncidentRow {
  if ('outcome' in inc) {
    return {
      id: inc.id,
      alertType: inc.alertType,
      severity: (inc.alert?.severity?.toUpperCase() ?? 'MEDIUM') as SampleIncident['severity'],
      status: inc.outcome,
      serverName: inc.server?.name ?? '—',
      openedAt: inc.diagnosedAt,
      summary: inc.narrativeText,
      rootCause: inc.rootCause ?? undefined,
      confidence: inc.confidenceScore ?? undefined,
    }
  }
  return {
    id: inc.id,
    alertType: inc.alertType,
    severity: inc.severity,
    status: inc.status,
    serverName: inc.serverName,
    openedAt: inc.openedAt,
    summary: inc.summary,
    rootCause: 'Primary database host unreachable via SSH',
    confidence: 0.82,
  }
}

export default function MemoryPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Incidents')
  const [selected, setSelected] = useState<IncidentRow | null>(null)
  const { data: apiIncidents, isLoading, isError } = useIncidents()

  const incidents = useMemo(() => {
    if (apiIncidents && apiIncidents.length > 0) {
      return apiIncidents.map(mapIncident)
    }
    if (isError || (!isLoading && (!apiIncidents || apiIncidents.length === 0))) {
      return sampleIncidents.map(mapIncident)
    }
    return []
  }, [apiIncidents, isError, isLoading])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Memory</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Organizational incident memory, patterns, and knowledge base
        </p>
      </div>

      <div className="flex gap-1 rounded-lg border border-border bg-background p-1 w-fit">
        {TABS.map((label) => (
          <button
            key={label}
            type="button"
            onClick={() => setTab(label)}
            className={cn(
              'rounded-md px-4 py-1.5 text-sm font-medium transition-colors',
              tab === label
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'Incidents' && (
        <div className="grid gap-3">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading incidents…</p>
          ) : incidents.length > 0 ? (
            incidents.map((inc) => (
              <Card
                key={inc.id}
                className="cursor-pointer transition-shadow hover:shadow-md"
                onClick={() => setSelected(inc)}
              >
                <CardContent className="flex items-start justify-between gap-4 p-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">{inc.alertType}</p>
                      <StatusBadge status={inc.severity} />
                      <Badge variant="outline">{inc.status}</Badge>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">{inc.summary}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {inc.serverName} · {new Date(inc.openedAt).toLocaleString()}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))
          ) : (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                No incidents recorded yet.
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {tab === 'Patterns' && (
        <div className="grid gap-4 md:grid-cols-2">
          {MOCK_PATTERNS.map((pattern) => (
            <Card key={pattern.id}>
              <CardHeader>
                <CardTitle className="text-base">{pattern.alertType}</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                <p>{pattern.count} occurrences · last on {pattern.server}</p>
                <p className="mt-1">{new Date(pattern.lastSeen).toLocaleString()}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {tab === 'Knowledge' && (
        <div className="grid gap-4">
          {MOCK_KNOWLEDGE.map((entry) => (
            <Card key={entry.id}>
              <CardHeader>
                <CardTitle className="text-base">{entry.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{entry.body}</p>
                <Badge variant="secondary" className="mt-3">
                  {entry.alertType}
                </Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {tab === 'Timeline' && (
        <Card>
          <CardContent className="p-0">
            <ul className="divide-y divide-border">
              {MOCK_TIMELINE.map((event) => (
                <li key={event.id} className="flex gap-4 px-6 py-4 text-sm">
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {new Date(event.at).toLocaleString()}
                  </span>
                  <div>
                    <p className="font-medium">{event.title}</p>
                    <p className="text-muted-foreground">{event.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.alertType ?? 'Incident'}
        description={selected?.serverName}
        footer={
          selected ? (
            <Button asChild className="w-full">
              <Link href="/automation">Propose Remediation</Link>
            </Button>
          ) : undefined
        }
      >
        {selected ? (
          <div className="space-y-5 text-sm">
            <div>
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Confidence
              </p>
              <Badge variant="info" className="mt-1">
                {Math.round((selected.confidence ?? 0.75) * 100)}% confident
              </Badge>
            </div>
            <div>
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Root cause
              </p>
              <p className="mt-1">
                {selected.rootCause ?? 'Analysis in progress — insufficient historical data.'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Evidence
              </p>
              <p className="mt-1 text-muted-foreground">{selected.summary}</p>
            </div>
          </div>
        ) : null}
      </Drawer>
    </div>
  )
}
