import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from '@/lib/api'
import { REFRESH_INTERVALS } from '@/lib/config'

export type InfraNodeType = 'SERVER' | 'CONTAINER' | 'VM' | 'HYPERVISOR' | 'NETWORK_DEVICE'

export interface TopologyNode {
  id: string
  type: InfraNodeType
  name: string
  externalId: string
  serverId: string | null
  metadata: Record<string, unknown> | null
  lastSeenAt: string
}

export interface TopologyEdge {
  id: string
  type: 'RUNS_ON' | 'CONNECTED_TO' | 'MANAGES'
  fromId: string
  toId: string
}

export interface TopologyGraph {
  nodes: TopologyNode[]
  edges: TopologyEdge[]
}

export interface DiscoverySource {
  id: string
  name: string
  type: string
  lastRunAt: string | null
  lastRunStatus: string | null
  createdAt: string
}

export function useTopology() {
  return useQuery({
    queryKey: ['topology'],
    queryFn: () => api<TopologyGraph>('/topology'),
    refetchInterval: REFRESH_INTERVALS.topology,
  })
}

export function useDiscoverySources() {
  return useQuery({
    queryKey: ['discovery-sources'],
    queryFn: () => api<DiscoverySource[]>('/discovery-sources'),
  })
}

function useInvalidating<TInput, TResult>(keys: string[], fn: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      for (const key of keys) {
        void queryClient.invalidateQueries({ queryKey: [key] })
      }
    },
  })
}

export function useDiscoverDocker() {
  return useInvalidating(['topology'], (serverId: string) =>
    api<{ discovered: number }>(`/servers/${serverId}/discover-docker`, { method: 'POST' }),
  )
}

export function useCreateDiscoverySource() {
  return useInvalidating(
    ['discovery-sources'],
    (input: {
      name: string
      type: 'PROXMOX'
      config: { host: string; tokenId: string; tokenSecret: string }
    }) => api<DiscoverySource>('/discovery-sources', { method: 'POST', body: JSON.stringify(input) }),
  )
}

export function useDeleteDiscoverySource() {
  return useInvalidating(['discovery-sources', 'topology'], (id: string) =>
    api<void>(`/discovery-sources/${id}`, { method: 'DELETE' }),
  )
}

export function useRunDiscoverySource() {
  return useInvalidating(['discovery-sources', 'topology'], (id: string) =>
    api<{ status: string }>(`/discovery-sources/${id}/run`, { method: 'POST' }),
  )
}
