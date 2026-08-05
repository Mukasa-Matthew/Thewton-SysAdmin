'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'

import { AppShell } from '@/components/shell/app-shell'
import { getAccessToken } from '@/lib/api'
import { useSetupStatus } from '@/lib/setup-status'

function LoadingScreen() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background">
      <p className="text-sm text-muted-foreground">Loading…</p>
    </main>
  )
}

export default function AppLayout({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [authChecked, setAuthChecked] = useState(false)
  const { data: setupStatus, isLoading: setupLoading } = useSetupStatus()

  useEffect(() => {
    if (!getAccessToken()) {
      router.replace('/login')
      return
    }
    setAuthChecked(true)
  }, [router])

  useEffect(() => {
    if (!authChecked || setupLoading) return
    if (setupStatus && !setupStatus.wizardCompleted) {
      router.replace('/setup')
    }
  }, [authChecked, setupLoading, setupStatus, router])

  if (!authChecked || setupLoading) {
    return <LoadingScreen />
  }

  if (setupStatus && !setupStatus.wizardCompleted) {
    return <LoadingScreen />
  }

  return <AppShell>{children}</AppShell>
}
