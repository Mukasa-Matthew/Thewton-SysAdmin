'use client'

import type { ReactNode } from 'react'
import { Search } from 'lucide-react'

import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

interface AppTopbarProps {
  title?: string
  children?: ReactNode
  className?: string
}

export function AppTopbar({ title, children, className }: AppTopbarProps) {
  return (
    <header
      className={cn(
        'flex h-14 shrink-0 items-center gap-4 border-b border-border bg-surface px-6',
        className,
      )}
    >
      <div className="min-w-0 flex-1">
        {title && (
          <h1 className="truncate text-lg font-semibold tracking-tight text-foreground">
            {title}
          </h1>
        )}
        {children}
      </div>

      <div className="relative w-full max-w-sm">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          placeholder="Search servers, alerts, actions…"
          className="pl-9"
        />
      </div>
    </header>
  )
}
