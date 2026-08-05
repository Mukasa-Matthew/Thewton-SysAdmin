import type { ReactNode } from 'react'

import { AppSidebar } from '@/components/shell/app-sidebar'
import { AppTopbar } from '@/components/shell/app-topbar'
import { cn } from '@/lib/utils'

interface AppShellProps {
  children: ReactNode
  title?: string
  topbar?: ReactNode
  className?: string
}

export function AppShell({ children, title, topbar, className }: AppShellProps) {
  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <AppSidebar />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {topbar ?? <AppTopbar title={title} />}
        <main className={cn('flex-1 overflow-y-auto p-6', className)}>{children}</main>
      </div>
    </div>
  )
}
