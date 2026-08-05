import { useQuery } from '@tanstack/react-query'

import { api } from '@/lib/api'

export interface SetupStatus {
  wizardCompleted: boolean
  databaseConnected: boolean
}

export function useSetupStatus() {
  return useQuery({
    queryKey: ['setup-status'],
    queryFn: () => api<SetupStatus>('/setup/status'),
    staleTime: 30_000,
    retry: 1,
  })
}
