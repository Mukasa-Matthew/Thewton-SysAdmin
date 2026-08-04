import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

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
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { ApiError, hasPermission } from '@/lib/api'
import { ProposeRemediationButton } from '@/pages/automation'
import {
  useApproveIncident,
  useCreateKnowledge,
  useIncident,
  useIncidents,
  useKnowledge,
  usePatterns,
  useServerTimeline,
  useUpdateIncidentOutcome,
  type IncidentOutcome,
} from '@/lib/memory'

type Tab = 'incidents' | 'patterns' | 'knowledge' | 'timeline'

function OutcomeBadge({ outcome }: { outcome: string }) {
  const styles =
    outcome === 'RESOLVED'
      ? 'bg-emerald-100 text-emerald-800'
      : outcome === 'FAILED' || outcome === 'REJECTED'
        ? 'bg-red-100 text-red-800'
        : 'bg-amber-100 text-amber-800'

  return <Badge className={styles}>{outcome.toLowerCase()}</Badge>
}

function AddKnowledgeDialog() {
  const create = useCreateKnowledge()
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [alertType, setAlertType] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    create.mutate(
      { title: title.trim(), body: body.trim(), alertType: alertType.trim() || undefined },
      {
        onSuccess: () => {
          setOpen(false)
          setTitle('')
          setBody('')
          setAlertType('')
        },
      },
    )
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          Add knowledge
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Knowledge base entry</DialogTitle>
          <DialogDescription>
            Capture an approved fix or operational note for future retrieval.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="kb-title">Title</Label>
            <Input id="kb-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="kb-type">Alert type (optional)</Label>
            <Input
              id="kb-type"
              value={alertType}
              onChange={(e) => setAlertType(e.target.value)}
              placeholder="HighCpuUsage"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="kb-body">Body</Label>
            <Textarea id="kb-body" value={body} onChange={(e) => setBody(e.target.value)} rows={5} required />
          </div>
          {create.isError ? (
            <Alert variant="destructive">
              <AlertDescription>
                {create.error instanceof ApiError ? create.error.message : 'Failed to save'}
              </AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function IncidentDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const canManage = hasPermission('servers.manage')
  const canAutomate = hasPermission('automation.execute')
  const { data: incident, isLoading } = useIncident(id)
  const approve = useApproveIncident()
  const updateOutcome = useUpdateIncidentOutcome()
  const [notes, setNotes] = useState('')

  if (isLoading || !incident) {
    return (
      <Dialog open onOpenChange={onClose}>
        <DialogContent>
          <p className="text-sm text-muted-foreground">Loading incident…</p>
        </DialogContent>
      </Dialog>
    )
  }

  const setOutcome = (outcome: IncidentOutcome) => {
    updateOutcome.mutate({ id, outcome, resolutionNotes: notes || undefined })
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{incident.alertType}</DialogTitle>
          <DialogDescription>
            Diagnosed {new Date(incident.diagnosedAt).toLocaleString()}
            {incident.server ? ` on ${incident.server.name}` : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <OutcomeBadge outcome={incident.outcome} />
            {incident.confidenceScore != null ? (
              <Badge className="bg-indigo-100 text-indigo-800">
                Confidence {Math.round(incident.confidenceScore * 100)}%
              </Badge>
            ) : null}
            <Badge variant="secondary">{incident.timeBucket}</Badge>
          </div>

          {incident.confidenceEvidence ? (
            <Alert>
              <AlertDescription>{incident.confidenceEvidence.summary}</AlertDescription>
            </Alert>
          ) : null}

          <div>
            <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Likely cause
            </h3>
            <p>{incident.rootCause ?? '—'}</p>
          </div>
          <div>
            <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Recommended fix
            </h3>
            <p className="whitespace-pre-wrap">{incident.recommendedFix ?? '—'}</p>
            {canAutomate && incident.server ? (
              <div className="mt-2">
                <ProposeRemediationButton
                  serverId={incident.server.id}
                  incidentId={incident.id}
                  recommendedFix={incident.recommendedFix}
                />
              </div>
            ) : null}
          </div>
          <div>
            <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Narrative
            </h3>
            <p className="whitespace-pre-wrap text-muted-foreground">{incident.narrativeText}</p>
          </div>

          {canManage && incident.outcome === 'OPEN' ? (
            <div className="space-y-2 border-t pt-3">
              <Label htmlFor="approve-notes">Engineer notes</Label>
              <Textarea
                id="approve-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  disabled={approve.isPending}
                  onClick={() => approve.mutate({ id, notes: notes || undefined })}
                >
                  Approve fix
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={updateOutcome.isPending}
                  onClick={() => setOutcome('FAILED')}
                >
                  Mark failed
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={updateOutcome.isPending}
                  onClick={() => setOutcome('REJECTED')}
                >
                  Reject
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default function MemoryPage() {
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'incidents'
  const serverId = params.get('serverId') ?? undefined
  const selectedId = params.get('incident') ?? undefined

  const { data: incidents, isLoading: loadingIncidents } = useIncidents(
    serverId ? { serverId } : undefined,
  )
  const { data: patterns, isLoading: loadingPatterns } = usePatterns()
  const { data: knowledge, isLoading: loadingKnowledge } = useKnowledge()
  const { data: timeline, isLoading: loadingTimeline } = useServerTimeline(serverId)

  const setTab = (next: Tab) => {
    const copy = new URLSearchParams(params)
    copy.set('tab', next)
    if (next !== 'timeline') {
      // keep serverId for filtering incidents if present
    }
    setParams(copy)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Memory</h2>
          <p className="text-sm text-muted-foreground">
            Institutional history that improves every diagnosis — with confidence you can audit.
          </p>
        </div>
        {tab === 'knowledge' ? <AddKnowledgeDialog /> : null}
      </div>

      <div className="flex rounded-md border w-fit">
        {(
          [
            ['incidents', 'Incidents'],
            ['patterns', 'Patterns'],
            ['knowledge', 'Knowledge'],
            ['timeline', 'Timeline'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            onClick={() => setTab(value)}
            className={
              value === tab
                ? 'bg-secondary px-3 py-1.5 text-xs font-medium'
                : 'px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground'
            }
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'incidents' ? (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Alert</TableHead>
                <TableHead>Server</TableHead>
                <TableHead>Outcome</TableHead>
                <TableHead>Confidence</TableHead>
                <TableHead>Diagnosed</TableHead>
                <TableHead>Cause</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loadingIncidents ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    Loading incidents…
                  </TableCell>
                </TableRow>
              ) : incidents && incidents.length > 0 ? (
                incidents.map((incident) => (
                  <TableRow
                    key={incident.id}
                    className="cursor-pointer"
                    onClick={() => {
                      const copy = new URLSearchParams(params)
                      copy.set('incident', incident.id)
                      setParams(copy)
                    }}
                  >
                    <TableCell className="font-medium">{incident.alertType}</TableCell>
                    <TableCell>
                      {incident.server ? (
                        <Link
                          to={`/servers/${incident.server.id}`}
                          className="text-indigo-600 hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {incident.server.name}
                        </Link>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell>
                      <OutcomeBadge outcome={incident.outcome} />
                    </TableCell>
                    <TableCell>
                      {incident.confidenceScore != null
                        ? `${Math.round(incident.confidenceScore * 100)}%`
                        : '—'}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Date(incident.diagnosedAt).toLocaleString()}
                    </TableCell>
                    <TableCell className="max-w-xs truncate text-muted-foreground">
                      {incident.rootCause ?? '—'}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    No incidents yet. Explain an alert to start building memory.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      ) : null}

      {tab === 'patterns' ? (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Alert type</TableHead>
                <TableHead>Server</TableHead>
                <TableHead>Count</TableHead>
                <TableHead>Last seen</TableHead>
                <TableHead>Sample</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loadingPatterns ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                    Loading patterns…
                  </TableCell>
                </TableRow>
              ) : patterns && patterns.length > 0 ? (
                patterns.map((pattern) => (
                  <TableRow key={pattern.id}>
                    <TableCell className="font-medium">{pattern.alertType}</TableCell>
                    <TableCell>{pattern.server?.name ?? 'any'}</TableCell>
                    <TableCell>{pattern.occurrenceCount}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Date(pattern.lastSeenAt).toLocaleString()}
                    </TableCell>
                    <TableCell className="max-w-md truncate text-muted-foreground">
                      {pattern.sampleNarrative}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                    No recurring patterns detected yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      ) : null}

      {tab === 'knowledge' ? (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Alert type</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Body</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loadingKnowledge ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                    Loading knowledge…
                  </TableCell>
                </TableRow>
              ) : knowledge && knowledge.length > 0 ? (
                knowledge.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="font-medium">{entry.title}</TableCell>
                    <TableCell>{entry.alertType ?? '—'}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Date(entry.createdAt).toLocaleString()}
                    </TableCell>
                    <TableCell className="max-w-md truncate text-muted-foreground">
                      {entry.body}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                    Knowledge base is empty. Approve a fix from an incident to seed it.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      ) : null}

      {tab === 'timeline' ? (
        <div className="space-y-3">
          {!serverId ? (
            <Alert>
              <AlertDescription>
                Open a server and use “View timeline”, or add{' '}
                <code>?tab=timeline&amp;serverId=…</code> to the URL.
              </AlertDescription>
            </Alert>
          ) : loadingTimeline ? (
            <p className="text-sm text-muted-foreground">Loading timeline…</p>
          ) : timeline && timeline.length > 0 ? (
            <ol className="space-y-3 border-l pl-4">
              {timeline.map((event) => (
                <li key={`${event.kind}-${event.id}`} className="relative space-y-1">
                  <span className="absolute -left-[21px] mt-1.5 size-2.5 rounded-full bg-indigo-500" />
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span>{new Date(event.at).toLocaleString()}</span>
                    <Badge variant="secondary">{event.kind}</Badge>
                    {event.outcome ? <OutcomeBadge outcome={event.outcome} /> : null}
                    {event.confidenceScore != null ? (
                      <span>{Math.round(event.confidenceScore * 100)}%</span>
                    ) : null}
                  </div>
                  <p className="font-medium">{event.title}</p>
                  <p className="text-sm text-muted-foreground">{event.detail}</p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-muted-foreground">No timeline events for this server.</p>
          )}
        </div>
      ) : null}

      {selectedId ? (
        <IncidentDetail
          id={selectedId}
          onClose={() => {
            const copy = new URLSearchParams(params)
            copy.delete('incident')
            setParams(copy)
          }}
        />
      ) : null}
    </div>
  )
}
