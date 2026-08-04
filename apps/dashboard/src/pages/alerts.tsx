import { useState } from 'react'
import { Link } from 'react-router-dom'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ApiError } from '@/lib/api'
import { useExplainAlert, type ExplainAlertResult } from '@/lib/ai'
import { useAlerts, type AlertRecord } from '@/lib/monitoring'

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

function ExplainDialog({
  alert,
  open,
  onOpenChange,
}: {
  alert: AlertRecord | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const explain = useExplainAlert()
  const [result, setResult] = useState<ExplainAlertResult | null>(null)

  const run = () => {
    if (!alert) return
    setResult(null)
    explain.mutate(alert.id, {
      onSuccess: (data) => setResult(data),
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (!next) {
          setResult(null)
          explain.reset()
        } else if (next && alert) {
          run()
        }
      }}
    >
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>AI explanation</DialogTitle>
          <DialogDescription>
            {alert
              ? `Grounded in live metrics, topology, and organizational memory for “${alert.name}”.`
              : 'Select an alert to explain.'}
          </DialogDescription>
        </DialogHeader>

        {explain.isPending ? (
          <p className="text-sm text-muted-foreground">
            Retrieving history, assembling context, and asking the AI…
          </p>
        ) : null}

        {explain.isError ? (
          <Alert variant="destructive">
            <AlertDescription>
              {explain.error instanceof ApiError
                ? explain.error.message
                : 'Failed to explain this alert'}
            </AlertDescription>
          </Alert>
        ) : null}

        {result ? (
          <div className="space-y-4 text-sm">
            <div>
              <p className="font-medium text-foreground">{result.summary}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                via {result.provider.name} ({result.provider.type}
                {result.provider.model ? ` / ${result.provider.model}` : ''})
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-indigo-100 text-indigo-800">
                Confidence {Math.round(result.confidence.score * 100)}%
              </Badge>
              <Badge variant="secondary">
                Seen {result.confidence.evidence.priorIncidentCount} time(s)
              </Badge>
              {result.confidence.evidence.timeBucketMatches > 0 ? (
                <Badge variant="secondary">
                  {result.confidence.evidence.timeBucketMatches} in{' '}
                  {result.confidence.evidence.currentTimeBucket.toLowerCase()}
                </Badge>
              ) : null}
            </div>
            <Alert>
              <AlertDescription>{result.confidence.evidence.summary}</AlertDescription>
            </Alert>

            <div>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Likely cause
              </h3>
              <p>{result.likelyCause}</p>
            </div>
            <div>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Explanation
              </h3>
              <p className="whitespace-pre-wrap leading-relaxed">{result.explanation}</p>
            </div>
            {result.recommendedActions.length > 0 ? (
              <div>
                <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Recommended actions
                </h3>
                <ul className="list-disc space-y-1 pl-5">
                  {result.recommendedActions.map((action) => (
                    <li key={action}>{action}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {result.relatedIncidents.length > 0 ? (
              <div>
                <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Related incidents
                </h3>
                <ul className="space-y-1">
                  {result.relatedIncidents.map((prior) => (
                    <li key={prior.id}>
                      <Link
                        to={`/memory?incident=${prior.id}`}
                        className="text-indigo-600 hover:underline"
                      >
                        {prior.alertType}
                      </Link>
                      <span className="text-muted-foreground">
                        {' '}
                        — {prior.outcome.toLowerCase()} ·{' '}
                        {new Date(prior.diagnosedAt).toLocaleDateString()}
                        {prior.rootCause ? ` · ${prior.rootCause}` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <p className="text-xs text-muted-foreground">
              Saved as incident{' '}
              <Link
                to={`/memory?incident=${result.incidentId}`}
                className="text-indigo-600 hover:underline"
              >
                {result.incidentId.slice(0, 8)}…
              </Link>
            </p>
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button onClick={run} disabled={!alert || explain.isPending}>
            {explain.isPending ? 'Explaining…' : 'Run again'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default function AlertsPage() {
  const [filter, setFilter] = useState<Filter>('FIRING')
  const { data: alerts, isLoading } = useAlerts(filter === 'ALL' ? undefined : filter)
  const [selected, setSelected] = useState<AlertRecord | null>(null)
  const [explainOpen, setExplainOpen] = useState(false)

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
              <TableHead className="text-right">AI</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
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
                      <Link
                        to={`/servers/${alert.server.id}`}
                        className="text-indigo-600 hover:underline"
                      >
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
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelected(alert)
                        setExplainOpen(true)
                      }}
                    >
                      Explain
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                  No {filter === 'ALL' ? '' : filter.toLowerCase()} alerts.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <ExplainDialog alert={selected} open={explainOpen} onOpenChange={setExplainOpen} />
    </div>
  )
}
