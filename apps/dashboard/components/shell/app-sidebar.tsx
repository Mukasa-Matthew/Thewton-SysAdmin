'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Bell,
  Bot,
  CircleHelp,
  KeyRound,
  LayoutDashboard,
  Network,
  Server,
  Settings,
  Sparkles,
  Workflow,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'

import { ThewtonMark } from '@/components/brand/thewton-mark'
import { Badge } from '@/components/ui/badge'
import { api, getSessionUser } from '@/lib/api'
import { BRAND } from '@/lib/brand'
import { firingAlertCount } from '@/lib/mock-data'
import type { AlertRecord } from '@/lib/monitoring'
import { cn } from '@/lib/utils'

const NAV_ITEMS = [
  { href: '/', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/servers', label: 'Servers', icon: Server },
  { href: '/topology', label: 'Topology', icon: Network },
  { href: '/alerts', label: 'Alerts', icon: Bell },
  { href: '/memory', label: 'Memory', icon: Sparkles },
  { href: '/automation', label: 'Automation', icon: Workflow },
  { href: '/ssh-keys', label: 'SSH Keys', icon: KeyRound },
  { href: '/ai-settings', label: 'AI Settings', icon: Bot },
] as const

const BOTTOM_ITEMS = [
  { href: '/settings', label: 'Settings', icon: Settings },
  { href: '/help', label: 'Help', icon: CircleHelp },
] as const

function normalizePath(pathname: string) {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.slice(0, -1)
  }
  return pathname
}

function isActive(pathname: string, href: string, exact?: boolean) {
  const path = normalizePath(pathname)
  const target = normalizePath(href)
  if (exact) return path === target
  return path === target || path.startsWith(`${target}/`)
}

function getInitials(name: string) {
  return name
    .split(/[\s._-]+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export function AppSidebar() {
  const pathname = usePathname()
  const user = getSessionUser()
  const displayName = user?.username ?? 'Guest'
  const role = user?.role ?? 'Viewer'

  const { data: firingAlerts } = useQuery({
    queryKey: ['alerts', 'FIRING', 'sidebar'],
    queryFn: () => api<AlertRecord[]>('/alerts?status=FIRING'),
    retry: 1,
  })
  const alertBadge = firingAlerts?.length ?? firingAlertCount

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-border bg-surface">
      <div className="border-b border-border px-5 py-5">
        <Link href="/" className="flex items-center gap-3">
          <ThewtonMark size={36} />
          <div className="flex min-w-0 flex-col">
            <span className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">
              {BRAND.short}
            </span>
            <span className="truncate text-sm font-semibold text-foreground">{BRAND.full}</span>
          </div>
        </Link>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const active = isActive(pathname, item.href, 'exact' in item ? item.exact : false)
          const Icon = item.icon

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                active
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span className="flex-1">{item.label}</span>
              {item.href === '/alerts' && alertBadge > 0 ? (
                <Badge variant="danger" className="h-5 min-w-5 px-1.5">
                  {alertBadge}
                </Badge>
              ) : null}
            </Link>
          )
        })}
      </nav>

      <div className="space-y-1 border-t border-border px-3 py-4">
        {BOTTOM_ITEMS.map((item) => {
          const active = isActive(pathname, item.href)
          const Icon = item.icon

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                active
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          )
        })}

        <div className="mt-3 flex items-center gap-3 rounded-lg border border-border bg-background px-3 py-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
            {getInitials(displayName)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">{displayName}</p>
            <p className="truncate text-xs text-muted-foreground">{role}</p>
          </div>
        </div>
      </div>
    </aside>
  )
}
