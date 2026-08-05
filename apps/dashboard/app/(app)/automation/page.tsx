'use client'

import Link from 'next/link'
import { Suspense, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'

import { ApprovalTimeline } from '@/components/approval-timeline'
import { Drawer } from '@/components/drawer'
import { StatusBadge } from '@/components/status-badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ApiError, hasPermission } from '@/lib/api'
import {
  useApproveAction,
  useAutomationAction,
  useAutomationActions,
  useExecuteAction,
  useRejectAction,
  type AutomationAction,
  type AutomationActionStatus,
} from '@/lib/automation'
import { sampleAutomationActions } from '@/lib/mock-data'
import { cn } from '@/lib/utils'

type ActionRow = {
  id: string
  title: string
  type: string
  status: AutomationActionStatus
  serverName: string
  serverId: string
  proposedBy: string
  createdAt: string
  rationale?: string | null
}

function mapApiAction(action: AutomationAction): ActionRow {
  return {
    id: action.id,
    title: action.title,
    type: action.type,
    status: action.status,
    serverName: action.server.name,
    serverId: action.server.id,
    proposedBy: action.proposedBy.username,
    createdAt: action.createdAt,
    rationale: action.rationale,
  }
}

function mapMockAction(action: (typeof sampleAutomationActions)[number]): ActionRow {
  return {
    id: action.id,
    title: action.title,
    type: action.type,
    status: action.status,
    serverName: action.serverName,
    serverId: 'srv-worker-03',
    proposedBy: action.proposedBy,
    createdAt: action.createdAt,
  }
}

function ActionDetailDrawer({
  actionId,
  fallback,
  onClose,
}: {
  actionId: string
  fallback: ActionRow | null
  onClose: () => void
}) {
  const canExecute = hasPermission('automation.execute')
  const { data: action, isLoading } = useAutomationAction(actionId)
  const approve = useApproveAction()
  const reject = useRejectAction()
  const execute = useExecuteAction()

  const detail = action ?? null
  const display = detail
    ? mapApiAction(detail)
    : fallback

  const busy = approve.isPending || reject.isPending || execute.isPending
  const error = approve.error ?? reject.error ?? execute.error
  const status = detail?.status ?? fallback?.status ?? 'PENDING_APPROVAL'

  return (
    <Drawer
      open
      onClose={onClose}
      title={display?.title ?? 'Automation action'}
      description={
        display
          ? `${display.type.replaceAll('_', ' ').toLowerCase()} on ${display.serverName}`
          : undefined
      }
      footer={
        canExecute && display ? (
          <div className="flex flex-wrap gap-2">
            {status === 'PENDING_APPROVAL' ? (
              <>
                <Button size="sm" disabled={busy} onClick={() => approve.mutate(actionId)}>
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => reject.mutate(actionId)}
                >
                  Reject
                </Button>
              </>
            ) : null}
            <Button
              size="sm"
              disabled={busy || status !== 'APPROVED'}
              onClick={() => execute.mutate(actionId)}
            >
              Execute
            </Button>
          </div>
        ) : undefined
      }
    >
      {isLoading && !fallback ? (
        <p className="text-sm text-muted-foreground">Loading action…</p>
      ) : display ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={display.status} />
            <span className="text-xs text-muted-foreground">
              Proposed by {display.proposedBy}
            </span>
          </div>

          <ApprovalTimeline status={status} />

          {detail?.rationale ?? display.rationale ? (
            <div>
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Rationale
              </p>
              <p className="mt-1 text-sm">{detail?.rationale ?? display.rationale}</p>
            </div>
          ) : null}

          {detail?.params ? (
            <div>
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Parameters
              </p>
              <pre className="mt-1 overflow-x-auto rounded-lg bg-accent p-3 text-xs">
                {JSON.stringify(detail.params, null, 2)}
              </pre>
            </div>
          ) : null}

          {detail?.logs && detail.logs.length > 0 ? (
            <div>
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Execution logs
              </p>
              <div className="mt-2 max-h-48 space-y-2 overflow-y-auto">
                {detail.logs.map((log) => (
                  <div key={log.id} className="rounded-md border p-2 font-mono text-xs">
                    <div className="flex justify-between gap-2">
                      <span>{log.phase}</span>
                      <span className="text-muted-foreground">exit {log.exitCode ?? '—'}</span>
                    </div>
                    <p className="text-muted-foreground">{log.command}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {error ? (
            <Alert variant="destructive">
              <AlertDescription>
                {error instanceof ApiError ? error.message : 'Action failed'}
              </AlertDescription>
            </Alert>
          ) : null}

          <Button variant="outline" size="sm" asChild>
            <Link href={`/servers/detail/?id=${display.serverId}`}>View server</Link>
          </Button>
        </div>
      ) : null}
    </Drawer>
  )
}

function AutomationPageContent() {
  const searchParams = useSearchParams()
  const selectedId = searchParams.get('action')
  const [localSelected, setLocalSelected] = useState<ActionRow | null>(null)

  const { data: apiActions, isLoading, isError } = useAutomationActions()

  const rows = useMemo(() => {
    if (apiActions && apiActions.length > 0) {
      return apiActions.map(mapApiAction)
    }
    if (isError || (!isLoading && (!apiActions || apiActions.length === 0))) {
      return sampleAutomationActions.map(mapMockAction)
    }
    return []
  }, [apiActions, isError, isLoading])

  const activeId = selectedId ?? localSelected?.id
  const activeFallback = localSelected ?? rows.find((r) => r.id === selectedId) ?? null

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Automation</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Approval-gated remediation — propose, approve, execute, roll back
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-accent/30 hover:bg-accent/30">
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
                <TableCell colSpan={5} className="py-12 text-center text-muted-foreground">
                  Loading actions…
                </TableCell>
              </TableRow>
            ) : rows.length > 0 ? (
              rows.map((action) => (
                <TableRow
                  key={action.id}
                  className={cn(
                    'cursor-pointer',
                    action.status === 'PENDING_APPROVAL' && 'bg-pending/5 hover:bg-pending/10',
                  )}
                  onClick={() => setLocalSelected(action)}
                >
                  <TableCell className="font-medium">{action.title}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {action.type.replaceAll('_', ' ').toLowerCase()}
                  </TableCell>
                  <TableCell>
                    <Link
                      href={`/servers/detail/?id=${action.serverId}`}
                      className="text-primary hover:underline"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {action.serverName}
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
                <TableCell colSpan={5} className="py-12 text-center text-muted-foreground">
                  No automation actions yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {activeId ? (
        <ActionDetailDrawer
          actionId={activeId}
          fallback={activeFallback}
          onClose={() => setLocalSelected(null)}
        />
      ) : null}
    </div>
  )
}

export default function AutomationPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-muted-foreground">Loading…</div>}>
      <AutomationPageContent />
    </Suspense>
  )
}
