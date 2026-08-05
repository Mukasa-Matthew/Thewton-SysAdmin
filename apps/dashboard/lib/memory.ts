import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from '@/lib/api'

export type IncidentOutcome = 'OPEN' | 'RESOLVED' | 'FAILED' | 'REJECTED'

export interface IncidentRecord {
  id: string
  alertType: string
  timeBucket: string
  narrativeText: string
  rootCause: string | null
  recommendedFix: string | null
  resolutionNotes: string | null
  outcome: IncidentOutcome
  confidenceScore: number | null
  confidenceEvidence: {
    priorIncidentCount: number
    recentIncidentCount: number
    resolvedCount: number
    failedOrRejectedCount: number
    timeBucketMatches: number
    currentTimeBucket: string
    relatedIncidentIds: string[]
    summary: string
  } | null
  diagnosedAt: string
  resolvedAt: string | null
  server: { id: string; name: string; hostname: string } | null
  alert?: { id: string; name: string; severity: string | null; status: string } | null
  knowledgeBaseEntries?: KnowledgeEntry[]
}

export interface KnowledgeEntry {
  id: string
  title: string
  body: string
  alertType: string | null
  createdAt: string
  server?: { id: string; name: string } | null
  sourceIncident?: { id: string; alertType: string } | null
}

export interface IncidentPattern {
  id: string
  alertType: string
  fingerprint: string
  occurrenceCount: number
  lastSeenAt: string
  sampleNarrative: string
  server: { id: string; name: string; hostname: string } | null
}

export interface TimelineEvent {
  id: string
  kind: 'incident' | 'knowledge'
  at: string
  title: string
  detail: string
  outcome?: string
  alertType?: string | null
  confidenceScore?: number | null
}

export function useIncidents(filters?: {
  serverId?: string
  alertType?: string
  outcome?: IncidentOutcome
}) {
  const params = new URLSearchParams()
  if (filters?.serverId) params.set('serverId', filters.serverId)
  if (filters?.alertType) params.set('alertType', filters.alertType)
  if (filters?.outcome) params.set('outcome', filters.outcome)
  const qs = params.toString()

  return useQuery({
    queryKey: ['memory-incidents', filters ?? {}],
    queryFn: () => api<IncidentRecord[]>(`/memory/incidents${qs ? `?${qs}` : ''}`),
  })
}

export function useIncident(id: string | undefined) {
  return useQuery({
    queryKey: ['memory-incident', id],
    queryFn: () => api<IncidentRecord>(`/memory/incidents/${id}`),
    enabled: Boolean(id),
  })
}

export function useKnowledge() {
  return useQuery({
    queryKey: ['memory-knowledge'],
    queryFn: () => api<KnowledgeEntry[]>('/memory/knowledge'),
  })
}

export function usePatterns() {
  return useQuery({
    queryKey: ['memory-patterns'],
    queryFn: () => api<IncidentPattern[]>('/memory/patterns'),
  })
}

export function useServerTimeline(serverId: string | undefined) {
  return useQuery({
    queryKey: ['memory-timeline', serverId],
    queryFn: () => api<TimelineEvent[]>(`/memory/timeline/${serverId}`),
    enabled: Boolean(serverId),
  })
}

export function useApproveIncident() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string }) =>
      api<{ incident: IncidentRecord; knowledge: KnowledgeEntry }>(
        `/memory/incidents/${id}/approve`,
        { method: 'POST', body: JSON.stringify({ notes }) },
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['memory-incidents'] })
      void queryClient.invalidateQueries({ queryKey: ['memory-incident'] })
      void queryClient.invalidateQueries({ queryKey: ['memory-knowledge'] })
      void queryClient.invalidateQueries({ queryKey: ['memory-patterns'] })
      void queryClient.invalidateQueries({ queryKey: ['memory-timeline'] })
    },
  })
}

export function useUpdateIncidentOutcome() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      outcome,
      resolutionNotes,
    }: {
      id: string
      outcome: IncidentOutcome
      resolutionNotes?: string
    }) =>
      api<IncidentRecord>(`/memory/incidents/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ outcome, resolutionNotes }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['memory-incidents'] })
      void queryClient.invalidateQueries({ queryKey: ['memory-incident'] })
      void queryClient.invalidateQueries({ queryKey: ['memory-timeline'] })
    },
  })
}

export function useCreateKnowledge() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: { title: string; body: string; alertType?: string; serverId?: string }) =>
      api<KnowledgeEntry>('/memory/knowledge', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['memory-knowledge'] })
    },
  })
}
