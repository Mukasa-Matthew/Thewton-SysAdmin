'use client'

import Link from 'next/link'
import { Bot, KeyRound, Settings } from 'lucide-react'

import { getSessionUser } from '@/lib/api'
import { BRAND } from '@/lib/brand'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

export default function SettingsPage() {
  const user = getSessionUser()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Organization preferences for {BRAND.full}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Organization</CardTitle>
            <CardDescription>Current session context</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between border-b border-border py-2">
              <span className="text-muted-foreground">User</span>
              <span className="font-medium">{user?.username ?? '—'}</span>
            </div>
            <div className="flex justify-between border-b border-border py-2">
              <span className="text-muted-foreground">Email</span>
              <span className="font-medium">{user?.email ?? '—'}</span>
            </div>
            <div className="flex justify-between border-b border-border py-2">
              <span className="text-muted-foreground">Role</span>
              <span className="font-medium">{user?.role ?? '—'}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">Org ID</span>
              <span className="font-mono text-xs">{user?.orgId ?? '—'}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10">
              <Bot className="size-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-base">AI providers</CardTitle>
              <CardDescription>
                Add Ollama (host + port), cloud API keys, Azure endpoint, or a custom base URL
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/ai-settings/">Open AI Settings</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10">
              <Settings className="size-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-base">Quick links</CardTitle>
              <CardDescription>Configure related surfaces</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/ai-settings/">
                <Bot className="size-4" />
                AI Settings
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/ssh-keys/">
                <KeyRound className="size-4" />
                SSH Keys
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
