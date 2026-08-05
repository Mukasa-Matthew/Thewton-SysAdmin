import { useQuery } from '@tanstack/react-query'

import { api, ApiError } from '@/lib/api'
import { REFRESH_INTERVALS } from '@/lib/config'

export interface TopologyNode {
  id: string
  type: string
  name: string
  externalId?: string | null
  serverId?: string | null
  metadata?: Record<string, unknown> | null
  lastSeenAt?: string
}

export interface TopologyEdge {
  id: string
  type: string
  /** Canonical API field names from NestJS TopologyService. */
  fromId: string
  toId: string
}

export interface TopologyGraph {
  nodes: TopologyNode[]
  edges: TopologyEdge[]
}

export function useTopologyGraph() {
  return useQuery({
    queryKey: ['topology'],
    queryFn: () => api<TopologyGraph>('/topology'),
    refetchInterval: REFRESH_INTERVALS.topology,
    retry: (count, error) => {
      if (error instanceof ApiError && error.status === 401) return false
      return count < 1
    },
  })
}

export function nodeStatusFromMetadata(metadata: unknown): string {
  if (metadata && typeof metadata === 'object' && 'status' in metadata) {
    return String((metadata as { status?: string }).status ?? 'UNKNOWN')
  }
  return 'UNKNOWN'
}
