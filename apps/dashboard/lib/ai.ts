import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api, ApiError } from '@/lib/api'

export type AiProviderType =
  | 'OLLAMA'
  | 'OPENAI'
  | 'ANTHROPIC'
  | 'GEMINI'
  | 'AZURE_OPENAI'
  | 'CUSTOM'

export interface AiProvider {
  id: string
  type: AiProviderType
  name: string
  isDefault: boolean
  createdAt: string
  config: Record<string, unknown>
}

export interface ProviderHealth {
  status: 'online' | 'degraded' | 'unreachable'
  message?: string
  latencyMs?: number
  providerId?: string
}

export interface ExplainAlertResult {
  summary: string
  explanation: string
  likelyCause: string
  recommendedActions: string[]
  rawText: string
  alertId: string
  incidentId: string
  confidence: {
    score: number
    evidence: {
      priorIncidentCount: number
      recentIncidentCount: number
      resolvedCount: number
      failedOrRejectedCount: number
      timeBucketMatches: number
      currentTimeBucket: string
      relatedIncidentIds: string[]
      summary: string
    }
  }
  relatedIncidents: {
    id: string
    alertType: string
    outcome: string
    timeBucket: string
    diagnosedAt: string
    rootCause?: string | null
    narrativeText: string
  }[]
  provider: {
    id: string
    type: AiProviderType
    name: string
    model?: string
  }
}

export const AI_PROVIDER_TYPES: { value: AiProviderType; label: string }[] = [
  { value: 'OLLAMA', label: 'Local LLM (Ollama)' },
  { value: 'OPENAI', label: 'OpenAI' },
  { value: 'ANTHROPIC', label: 'Anthropic Claude' },
  { value: 'GEMINI', label: 'Google Gemini' },
  { value: 'AZURE_OPENAI', label: 'Azure OpenAI' },
  { value: 'CUSTOM', label: 'Custom Enterprise Endpoint' },
]

export function useAiProviders(enabled = true) {
  return useQuery({
    queryKey: ['ai-providers'],
    queryFn: () => api<AiProvider[]>('/ai/providers'),
    enabled,
    retry: (count, error) => {
      if (error instanceof ApiError && (error.status === 401 || error.status === 404)) return false
      return count < 1
    },
  })
}

export function useAiProviderHealth(enabled = true) {
  return useQuery({
    queryKey: ['ai-providers-health'],
    queryFn: () => api<ProviderHealth>('/ai/providers/health'),
    refetchInterval: 60_000,
    enabled,
    retry: (count, error) => {
      if (error instanceof ApiError && (error.status === 401 || error.status === 404)) return false
      return count < 1
    },
  })
}

export function useCreateAiProvider() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: {
      type: AiProviderType
      name: string
      isDefault?: boolean
      config: Record<string, unknown>
    }) => api<AiProvider>('/ai/providers', { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['ai-providers'] })
      void queryClient.invalidateQueries({ queryKey: ['ai-providers-health'] })
    },
  })
}

export function useUpdateAiProvider() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; name?: string; isDefault?: boolean; config?: Record<string, unknown> }) =>
      api<AiProvider>(`/ai/providers/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['ai-providers'] })
      void queryClient.invalidateQueries({ queryKey: ['ai-providers-health'] })
    },
  })
}

export function useDeleteAiProvider() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api<void>(`/ai/providers/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['ai-providers'] })
      void queryClient.invalidateQueries({ queryKey: ['ai-providers-health'] })
    },
  })
}

export function useSetDefaultAiProvider() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      api<AiProvider>(`/ai/providers/${id}/default`, { method: 'POST' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['ai-providers'] })
      void queryClient.invalidateQueries({ queryKey: ['ai-providers-health'] })
    },
  })
}

export function useTestAiProvider() {
  return useMutation({
    mutationFn: (body: { id?: string; type?: AiProviderType; config?: Record<string, unknown> }) =>
      api<ProviderHealth>('/ai/providers/test', { method: 'POST', body: JSON.stringify(body) }),
  })
}

export function useExplainAlert() {
  return useMutation({
    mutationFn: (alertId: string) =>
      api<ExplainAlertResult>(`/ai/explain/alert/${alertId}`, { method: 'POST' }),
  })
}

/** Builds the encrypted config blob from the settings form fields. */
export function buildProviderConfig(
  type: AiProviderType,
  fields: {
    host: string
    port: string
    model: string
    apiKey: string
    baseUrl: string
    endpoint: string
    deployment: string
  },
): Record<string, unknown> {
  switch (type) {
    case 'OLLAMA':
      return {
        host: fields.host,
        port: Number(fields.port) || 11434,
        model: fields.model,
      }
    case 'CUSTOM':
      return {
        baseUrl: fields.baseUrl,
        apiKey: fields.apiKey || undefined,
        model: fields.model,
      }
    case 'AZURE_OPENAI':
      return {
        apiKey: fields.apiKey,
        endpoint: fields.endpoint,
        deployment: fields.deployment,
        model: fields.model || fields.deployment,
      }
    default:
      return { apiKey: fields.apiKey, model: fields.model }
  }
}
