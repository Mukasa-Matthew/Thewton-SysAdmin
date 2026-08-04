import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'

import { getAccessToken } from '@/lib/api'
import { useSetupStatus } from '@/lib/setup-status'

function LoadingScreen() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background">
      <p className="text-sm text-muted-foreground">Loading…</p>
    </main>
  )
}

/**
 * Wraps every route except /setup: while the wizard has not been completed,
 * the whole app redirects to /setup (ticket 2.7).
 */
export function RequireSetupComplete({ children }: { children: ReactNode }) {
  const { data, isLoading } = useSetupStatus()

  if (isLoading) {
    return <LoadingScreen />
  }

  if (data && !data.wizardCompleted) {
    return <Navigate to="/setup" replace />
  }

  return <>{children}</>
}

/** Requires a signed-in session; otherwise redirects to /login. */
export function RequireAuth({ children }: { children: ReactNode }) {
  if (!getAccessToken()) {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}
