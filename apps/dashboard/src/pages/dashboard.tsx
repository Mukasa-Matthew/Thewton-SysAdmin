import { Link } from 'react-router-dom'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useServers, useSshKeys } from '@/lib/inventory'
import { useAlerts } from '@/lib/monitoring'

export default function DashboardPage() {
  const { data: servers } = useServers()
  const { data: sshKeys } = useSshKeys()
  const { data: firingAlerts } = useAlerts('FIRING')

  const reachable = servers?.filter((s) => s.status === 'REACHABLE').length ?? 0
  const unreachable = servers?.filter((s) => s.status === 'UNREACHABLE').length ?? 0

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Overview</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Thewton SysAdmin — inventory, monitoring, AI diagnostics, and approval-gated automation.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Servers</CardDescription>
            <CardTitle className="text-3xl">{servers?.length ?? '—'}</CardTitle>
          </CardHeader>
          <CardContent>
            <Link to="/servers" className="text-sm text-indigo-600 hover:underline">
              Manage inventory
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Reachable</CardDescription>
            <CardTitle className="text-3xl text-emerald-600">{reachable}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Passing SSH checks</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Unreachable</CardDescription>
            <CardTitle className="text-3xl text-red-600">{unreachable}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Failing SSH checks</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Firing alerts</CardDescription>
            <CardTitle className="text-3xl text-red-600">{firingAlerts?.length ?? '—'}</CardTitle>
          </CardHeader>
          <CardContent>
            <Link to="/alerts" className="text-sm text-indigo-600 hover:underline">
              View alerts
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>SSH keys</CardDescription>
            <CardTitle className="text-3xl">{sshKeys?.length ?? '—'}</CardTitle>
          </CardHeader>
          <CardContent>
            <Link to="/ssh-keys" className="text-sm text-indigo-600 hover:underline">
              Manage keys
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
