import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { api } from '@/lib/api'

export interface ServerGroup {
  id: string
  name: string
  description: string | null
}

export interface Tag {
  id: string
  name: string
  color: string | null
}

export interface SshKey {
  id: string
  name: string
  publicKey: string | null
  fingerprint: string | null
  createdAt: string
}

export type ServerStatus = 'UNKNOWN' | 'REACHABLE' | 'UNREACHABLE'

export interface Server {
  id: string
  name: string
  hostname: string
  port: number
  sshUsername: string | null
  description: string | null
  status: ServerStatus
  osName: string | null
  osVersion: string | null
  kernel: string | null
  arch: string | null
  lastCheckedAt: string | null
  monitoringEnabled: boolean
  nodeExporterPort: number
  groupId: string | null
  sshKeyId: string | null
  group: ServerGroup | null
  sshKey: { id: string; name: string; fingerprint: string | null } | null
  tags: Tag[]
}

export interface ServerInput {
  name: string
  hostname: string
  port?: number
  sshUsername?: string
  description?: string
  groupId?: string | null
  sshKeyId?: string | null
  tagIds?: string[]
  monitoringEnabled?: boolean
  nodeExporterPort?: number
}

export interface CheckResult {
  reachable: boolean
  error?: string
  server: Server
}

export function useServers() {
  return useQuery({ queryKey: ['servers'], queryFn: () => api<Server[]>('/servers') })
}

export function useGroups() {
  return useQuery({ queryKey: ['server-groups'], queryFn: () => api<ServerGroup[]>('/server-groups') })
}

export function useTags() {
  return useQuery({ queryKey: ['tags'], queryFn: () => api<Tag[]>('/tags') })
}

export function useSshKeys() {
  return useQuery({ queryKey: ['ssh-keys'], queryFn: () => api<SshKey[]>('/ssh-keys') })
}

function useInvalidatingMutation<TInput, TResult>(
  keys: string[],
  fn: (input: TInput) => Promise<TResult>,
) {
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

export function useCreateServer() {
  return useInvalidatingMutation(['servers'], (input: ServerInput) =>
    api<Server>('/servers', { method: 'POST', body: JSON.stringify(input) }),
  )
}

export function useUpdateServer() {
  return useInvalidatingMutation(['servers'], ({ id, ...input }: ServerInput & { id: string }) =>
    api<Server>(`/servers/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
  )
}

export function useDeleteServer() {
  return useInvalidatingMutation(['servers'], (id: string) =>
    api<void>(`/servers/${id}`, { method: 'DELETE' }),
  )
}

export function useCheckServer() {
  return useInvalidatingMutation(['servers'], (id: string) =>
    api<CheckResult>(`/servers/${id}/check`, { method: 'POST' }),
  )
}

export function useCreateGroup() {
  return useInvalidatingMutation(
    ['server-groups'],
    (input: { name: string; description?: string }) =>
      api<ServerGroup>('/server-groups', { method: 'POST', body: JSON.stringify(input) }),
  )
}

export function useDeleteGroup() {
  return useInvalidatingMutation(['server-groups', 'servers'], (id: string) =>
    api<void>(`/server-groups/${id}`, { method: 'DELETE' }),
  )
}

export function useCreateTag() {
  return useInvalidatingMutation(['tags'], (input: { name: string; color?: string }) =>
    api<Tag>('/tags', { method: 'POST', body: JSON.stringify(input) }),
  )
}

export function useDeleteTag() {
  return useInvalidatingMutation(['tags', 'servers'], (id: string) =>
    api<void>(`/tags/${id}`, { method: 'DELETE' }),
  )
}

export function useCreateSshKey() {
  return useInvalidatingMutation(['ssh-keys'], (input: { name: string; privateKey?: string }) =>
    api<SshKey>('/ssh-keys', { method: 'POST', body: JSON.stringify(input) }),
  )
}

export function useDeleteSshKey() {
  return useInvalidatingMutation(['ssh-keys', 'servers'], (id: string) =>
    api<void>(`/ssh-keys/${id}`, { method: 'DELETE' }),
  )
}
