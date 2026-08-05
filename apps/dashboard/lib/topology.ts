import { useQuery } from '@tanstack/react-query'

import { api } from '@/lib/api'
import { REFRESH_INTERVALS } from '@/lib/config'

export interface TopologyNode {
  id: string
  type: string
  name: string
  externalId?: string | null
  metadata?: Record<string, unknown>
}

export interface TopologyEdge {
  id: string
  type: string
  sourceId: string
  targetId: string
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
    retry: 1,
  })
}
