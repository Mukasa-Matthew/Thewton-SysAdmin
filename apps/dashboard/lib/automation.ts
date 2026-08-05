import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api, ApiError } from '@/lib/api'

export type AutomationActionType =
  | 'RESTART_SERVICE'
  | 'RESTART_CONTAINER'
  | 'RESTART_VM'
  | 'RUN_SCRIPT'

export type AutomationActionStatus =
  | 'PENDING_APPROVAL'
  | 'REJECTED'
  | 'APPROVED'
  | 'RUNNING'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'ROLLED_BACK'

export interface AutomationAction {
  id: string
  serverId: string
  incidentId: string | null
  type: AutomationActionType
  status: AutomationActionStatus
  params: Record<string, unknown>
  title: string
  rationale: string | null
  approvedAt: string | null
  executedAt: string | null
  rolledBackAt: string | null
  errorMessage: string | null
  createdAt: string
  server: { id: string; name: string; hostname: string }
  incident: { id: string; alertType: string } | null
  snapshot: { id: string; snapshot: Record<string, unknown>; createdAt: string } | null
  proposedBy: { id: string; username: string }
  approvedBy: { id: string; username: string } | null
  rejectedBy: { id: string; username: string } | null
  logs?: AutomationExecutionLog[]
}

export interface AutomationExecutionLog {
  id: string
  phase: 'PRECHECK' | 'EXECUTE' | 'ROLLBACK'
  command: string
  exitCode: number | null
  stdout: string
  stderr: string
  startedAt: string
  finishedAt: string
}

export interface ProposeActionInput {
  serverId: string
  incidentId?: string
  type: AutomationActionType
  params: Record<string, unknown>
  title: string
  rationale?: string
}

/** Heuristic prefills from recommended-fix text (still requires explicit propose). */
export function inferRemediationFromText(text: string | null | undefined): {
  type: AutomationActionType
  params: Record<string, unknown>
  title: string
} | null {
  if (!text) return null

  const docker = /docker\s+restart\s+([a-zA-Z0-9][a-zA-Z0-9_.-]*)/i.exec(text)
  if (docker) {
    return {
      type: 'RESTART_CONTAINER',
      params: { containerId: docker[1] },
      title: `Restart container ${docker[1]}`,
    }
  }

  const unit = /systemctl\s+restart\s+([a-zA-Z0-9@._-]+)/i.exec(text)
  if (unit) {
    return {
      type: 'RESTART_SERVICE',
      params: { unit: unit[1] },
      title: `Restart service ${unit[1]}`,
    }
  }

  return null
}

export function useAutomationActions(status?: AutomationActionStatus) {
  const params = new URLSearchParams()
  if (status) params.set('status', status)
  const qs = params.toString()

  return useQuery({
    queryKey: ['automation-actions', status ?? 'all'],
    queryFn: () => api<AutomationAction[]>(`/automation/actions${qs ? `?${qs}` : ''}`),
    retry: (failureCount, error) => {
      if (error instanceof ApiError && (error.status === 401 || error.status === 404)) {
        return false
      }
      return failureCount < 1
    },
  })
}

export function useAutomationAction(id: string | undefined) {
  const isRealId = Boolean(id) && !id!.startsWith('auto-') && !id!.startsWith('srv-')
  return useQuery({
    queryKey: ['automation-action', id],
    queryFn: () => api<AutomationAction>(`/automation/actions/${id}`),
    enabled: isRealId,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && (error.status === 401 || error.status === 404)) {
        return false
      }
      return failureCount < 1
    },
  })
}

function useInvalidateAutomation() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['automation-actions'] })
    void queryClient.invalidateQueries({ queryKey: ['automation-action'] })
  }
}

export function useProposeAction() {
  const invalidate = useInvalidateAutomation()
  return useMutation({
    mutationFn: (body: ProposeActionInput) =>
      api<AutomationAction>('/automation/actions', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    onSuccess: invalidate,
  })
}

export function useApproveAction() {
  const invalidate = useInvalidateAutomation()
  return useMutation({
    mutationFn: (id: string) =>
      api<AutomationAction>(`/automation/actions/${id}/approve`, { method: 'POST' }),
    onSuccess: invalidate,
  })
}

export function useRejectAction() {
  const invalidate = useInvalidateAutomation()
  return useMutation({
    mutationFn: (id: string) =>
      api<AutomationAction>(`/automation/actions/${id}/reject`, { method: 'POST' }),
    onSuccess: invalidate,
  })
}

export function useExecuteAction() {
  const invalidate = useInvalidateAutomation()
  return useMutation({
    mutationFn: (id: string) =>
      api<AutomationAction>(`/automation/actions/${id}/execute`, { method: 'POST' }),
    onSuccess: invalidate,
  })
}

export function useRollbackAction() {
  const invalidate = useInvalidateAutomation()
  return useMutation({
    mutationFn: (id: string) =>
      api<AutomationAction>(`/automation/actions/${id}/rollback`, { method: 'POST' }),
    onSuccess: invalidate,
  })
}
