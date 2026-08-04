import { useMemo, useState, type FormEvent } from 'react'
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
import {
  useApproveAction,
  useAutomationAction,
  useAutomationActions,
  useExecuteAction,
  useProposeAction,
  useRejectAction,
  useRollbackAction,
  type AutomationActionStatus,
  type AutomationActionType,
} from '@/lib/automation'
import { useServers } from '@/lib/inventory'

const STATUS_FILTERS: Array<{ value: '' | AutomationActionStatus; label: string }> = [
  { value: '', label: 'All' },
  { value: 'PENDING_APPROVAL', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'SUCCEEDED', label: 'Succeeded' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'ROLLED_BACK', label: 'Rolled back' },
  { value: 'REJECTED', label: 'Rejected' },
]

function StatusBadge({ status }: { status: string }) {
  const styles =
    status === 'PENDING_APPROVAL'
      ? 'bg-amber-100 text-amber-900'
      : status === 'SUCCEEDED'
        ? 'bg-emerald-100 text-emerald-800'
        : status === 'FAILED' || status === 'REJECTED'
          ? 'bg-red-100 text-red-800'
          : status === 'APPROVED' || status === 'RUNNING'
            ? 'bg-sky-100 text-sky-800'
            : 'bg-slate-100 text-slate-700'

  return <Badge className={styles}>{status.toLowerCase().replaceAll('_', ' ')}</Badge>
}

function paramsForType(type: AutomationActionType, raw: string): Record<string, unknown> {
  if (type === 'RESTART_SERVICE') return { unit: raw.trim() }
  if (type === 'RESTART_CONTAINER') return { containerId: raw.trim() }
  if (type === 'RESTART_VM') {
    const [vmid, node] = raw.split(',').map((part) => part.trim())
    return node ? { vmid, node } : { vmid }
  }
  return { script: raw.trim() }
}

function ProposeDialog({
  defaultServerId,
  defaultType = 'RESTART_SERVICE',
  defaultParam = '',
  defaultTitle = '',
  defaultRationale = '',
  incidentId,
  triggerLabel = 'Propose action',
}: {
  defaultServerId?: string
  defaultType?: AutomationActionType
  defaultParam?: string
  defaultTitle?: string
  defaultRationale?: string
  incidentId?: string
  triggerLabel?: string
}) {
  const canExecute = hasPermission('automation.execute')
  const propose = useProposeAction()
  const { data: servers } = useServers()
  const [open, setOpen] = useState(false)
  const [serverId, setServerId] = useState(defaultServerId ?? '')
  const [type, setType] = useState<AutomationActionType>(defaultType)
  const [param, setParam] = useState(defaultParam)
  const [title, setTitle] = useState(defaultTitle)
  const [rationale, setRationale] = useState(defaultRationale)

  if (!canExecute) return null

  const paramLabel =
    type === 'RESTART_SERVICE'
      ? 'systemd unit'
      : type === 'RESTART_CONTAINER'
        ? 'container id'
        : type === 'RESTART_VM'
          ? 'vmid[,node]'
          : 'sandboxed script'

  const submit = (event: FormEvent) => {
    event.preventDefault()
    propose.mutate(
      {
        serverId,
        incidentId,
        type,
        params: paramsForType(type, param),
        title: title.trim(),
        rationale: rationale.trim() || undefined,
      },
      {
        onSuccess: () => {
          setOpen(false)
        },
      },
    )
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">{triggerLabel}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Propose remediation</DialogTitle>
          <DialogDescription>
            Actions stay pending until an operator explicitly approves and executes them.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="auto-server">Server</Label>
            <select
              id="auto-server"
              className="flex h-9 w-full rounded-md border bg-transparent px-3 text-sm"
              value={serverId}
              onChange={(e) => setServerId(e.target.value)}
              required
            >
              <option value="">Select server…</option>
              {(servers ?? []).map((server) => (
                <option key={server.id} value={server.id}>
                  {server.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="auto-type">Action type</Label>
            <select
              id="auto-type"
              className="flex h-9 w-full rounded-md border bg-transparent px-3 text-sm"
              value={type}
              onChange={(e) => setType(e.target.value as AutomationActionType)}
            >
              <option value="RESTART_SERVICE">Restart service</option>
              <option value="RESTART_CONTAINER">Restart container</option>
              <option value="RESTART_VM">Restart VM</option>
              <option value="RUN_SCRIPT">Run sandboxed script</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="auto-param">{paramLabel}</Label>
            <Input
              id="auto-param"
              value={param}
              onChange={(e) => setParam(e.target.value)}
              required
              placeholder={
                type === 'RUN_SCRIPT' ? 'systemctl reload nginx' : type === 'RESTART_VM' ? '101,pve' : ''
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="auto-title">Title</Label>
            <Input
              id="auto-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="auto-rationale">Rationale</Label>
            <Textarea
              id="auto-rationale"
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
              rows={3}
            />
          </div>
          {propose.isError ? (
            <Alert variant="destructive">
              <AlertDescription>
                {propose.error instanceof ApiError ? propose.error.message : 'Propose failed'}
              </AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter>
            <Button type="submit" disabled={propose.isPending}>
              {propose.isPending ? 'Submitting…' : 'Propose'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function ActionDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const canExecute = hasPermission('automation.execute')
  const { data: action, isLoading } = useAutomationAction(id)
  const approve = useApproveAction()
  const reject = useRejectAction()
  const execute = useExecuteAction()
  const rollback = useRollbackAction()

  const busy =
    approve.isPending || reject.isPending || execute.isPending || rollback.isPending

  const error =
    approve.error || reject.error || execute.error || rollback.error

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="sm:max-w-2xl">
        {isLoading || !action ? (
          <p className="text-sm text-muted-foreground">Loading action…</p>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{action.title}</DialogTitle>
              <DialogDescription>
                {action.type.replaceAll('_', ' ')} on {action.server.name}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={action.status} />
                {action.incident ? (
                  <Badge variant="secondary">incident {action.incident.alertType}</Badge>
                ) : null}
              </div>

              {action.rationale ? (
                <div>
                  <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Rationale
                  </h3>
                  <p className="whitespace-pre-wrap">{action.rationale}</p>
                </div>
              ) : null}

              <div>
                <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Params
                </h3>
                <pre className="overflow-x-auto rounded-md bg-secondary/60 p-3 text-xs">
                  {JSON.stringify(action.params, null, 2)}
                </pre>
              </div>

              {action.snapshot ? (
                <div>
                  <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Rollback snapshot
                  </h3>
                  <pre className="overflow-x-auto rounded-md bg-secondary/60 p-3 text-xs">
                    {JSON.stringify(action.snapshot.snapshot, null, 2)}
                  </pre>
                </div>
              ) : null}

              {action.errorMessage ? (
                <Alert variant="destructive">
                  <AlertDescription>{action.errorMessage}</AlertDescription>
                </Alert>
              ) : null}

              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Execution logs
                </h3>
                {action.logs && action.logs.length > 0 ? (
                  <div className="max-h-56 space-y-2 overflow-y-auto">
                    {action.logs.map((log) => (
                      <div key={log.id} className="rounded-md border p-2 font-mono text-xs">
                        <div className="mb-1 flex justify-between gap-2">
                          <span>{log.phase}</span>
                          <span className="text-muted-foreground">exit {log.exitCode ?? '—'}</span>
                        </div>
                        <div className="text-muted-foreground">{log.command}</div>
                        {log.stdout ? <pre className="mt-1 whitespace-pre-wrap">{log.stdout}</pre> : null}
                        {log.stderr ? (
                          <pre className="mt-1 whitespace-pre-wrap text-red-700">{log.stderr}</pre>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground">No logs yet.</p>
                )}
              </div>

              {error ? (
                <Alert variant="destructive">
                  <AlertDescription>
                    {error instanceof ApiError ? error.message : 'Action failed'}
                  </AlertDescription>
                </Alert>
              ) : null}

              {canExecute ? (
                <div className="flex flex-wrap gap-2 border-t pt-3">
                  {action.status === 'PENDING_APPROVAL' ? (
                    <>
                      <Button size="sm" disabled={busy} onClick={() => approve.mutate(id)}>
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => reject.mutate(id)}
                      >
                        Reject
                      </Button>
                    </>
                  ) : null}
                  {action.status === 'APPROVED' ? (
                    <Button size="sm" disabled={busy} onClick={() => execute.mutate(id)}>
                      Execute
                    </Button>
                  ) : null}
                  {action.status === 'SUCCEEDED' && action.type !== 'RUN_SCRIPT' ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => rollback.mutate(id)}
                    >
                      Rollback
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

export function ProposeRemediationButton(props: {
  serverId?: string
  incidentId?: string
  recommendedFix?: string | null
  triggerLabel?: string
}) {
  const inferred = useMemo(() => {
    if (!props.recommendedFix) return null
    const docker = /docker\s+restart\s+([a-zA-Z0-9][a-zA-Z0-9_.-]*)/i.exec(props.recommendedFix)
    if (docker) {
      return {
        type: 'RESTART_CONTAINER' as const,
        param: docker[1],
        title: `Restart container ${docker[1]}`,
      }
    }
    const unit = /systemctl\s+restart\s+([a-zA-Z0-9@._-]+)/i.exec(props.recommendedFix)
    if (unit) {
      return {
        type: 'RESTART_SERVICE' as const,
        param: unit[1],
        title: `Restart service ${unit[1]}`,
      }
    }
    return null
  }, [props.recommendedFix])

  return (
    <ProposeDialog
      defaultServerId={props.serverId}
      incidentId={props.incidentId}
      defaultType={inferred?.type ?? 'RESTART_SERVICE'}
      defaultParam={inferred?.param ?? ''}
      defaultTitle={inferred?.title ?? ''}
      defaultRationale={props.recommendedFix ?? ''}
      triggerLabel={props.triggerLabel ?? 'Propose remediation'}
    />
  )
}

export default function AutomationPage() {
  const [params, setParams] = useSearchParams()
  const status = (params.get('status') as AutomationActionStatus | null) || undefined
  const selectedId = params.get('action') ?? undefined
  const { data: actions, isLoading } = useAutomationActions(status)
  const canExecute = hasPermission('automation.execute')

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Automation</h2>
          <p className="text-sm text-muted-foreground">
            Approval-gated remediation over SSH — propose, approve, execute, roll back.
          </p>
        </div>
        {canExecute ? <ProposeDialog /> : null}
      </div>

      <div className="flex flex-wrap rounded-md border w-fit">
        {STATUS_FILTERS.map((filter) => (
          <button
            key={filter.label}
            onClick={() => {
              const copy = new URLSearchParams(params)
              if (filter.value) copy.set('status', filter.value)
              else copy.delete('status')
              setParams(copy)
            }}
            className={
              (status ?? '') === filter.value
                ? 'bg-secondary px-3 py-1.5 text-xs font-medium'
                : 'px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground'
            }
          >
            {filter.label}
          </button>
        ))}
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Server</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Proposed</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                  Loading actions…
                </TableCell>
              </TableRow>
            ) : actions && actions.length > 0 ? (
              actions.map((action) => (
                <TableRow
                  key={action.id}
                  className={
                    action.status === 'PENDING_APPROVAL'
                      ? 'cursor-pointer bg-amber-50/70'
                      : 'cursor-pointer'
                  }
                  onClick={() => {
                    const copy = new URLSearchParams(params)
                    copy.set('action', action.id)
                    setParams(copy)
                  }}
                >
                  <TableCell className="font-medium">{action.title}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {action.type.replaceAll('_', ' ').toLowerCase()}
                  </TableCell>
                  <TableCell>
                    <Link
                      to={`/servers/${action.server.id}`}
                      className="text-indigo-600 hover:underline"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {action.server.name}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={action.status} />
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {new Date(action.createdAt).toLocaleString()}
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                  No automation actions yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {selectedId ? (
        <ActionDetail
          id={selectedId}
          onClose={() => {
            const copy = new URLSearchParams(params)
            copy.delete('action')
            setParams(copy)
          }}
        />
      ) : null}
    </div>
  )
}
