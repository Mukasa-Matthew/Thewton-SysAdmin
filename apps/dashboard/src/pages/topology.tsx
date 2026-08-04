import { useState, type FormEvent } from 'react'

import { TopologyGraphChart } from '@/components/topology-graph'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { hasPermission } from '@/lib/api'
import {
  useCreateDiscoverySource,
  useDeleteDiscoverySource,
  useDiscoverySources,
  useRunDiscoverySource,
  useTopology,
} from '@/lib/topology'

function AddSourceDialog() {
  const createSource = useCreateDiscoverySource()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ name: '', host: '', tokenId: '', tokenSecret: '' })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    createSource.mutate(
      {
        name: form.name.trim(),
        type: 'PROXMOX',
        config: {
          host: form.host.trim(),
          tokenId: form.tokenId.trim(),
          tokenSecret: form.tokenSecret,
        },
      },
      { onSuccess: () => setOpen(false) },
    )
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) {
          setForm({ name: '', host: '', tokenId: '', tokenSecret: '' })
          createSource.reset()
        }
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          Add Proxmox source
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add Proxmox discovery source</DialogTitle>
          <DialogDescription>
            Thewton enumerates Proxmox nodes, VMs, and containers using an API token. The token is
            stored encrypted. VMware, Hyper-V, and SNMP sources arrive in later updates.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="source-name">Name</Label>
            <Input
              id="source-name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="lab-proxmox"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="source-host">Host URL</Label>
            <Input
              id="source-host"
              value={form.host}
              onChange={(e) => setForm({ ...form, host: e.target.value })}
              placeholder="https://pve.example.com:8006"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="source-token-id">API token id</Label>
            <Input
              id="source-token-id"
              value={form.tokenId}
              onChange={(e) => setForm({ ...form, tokenId: e.target.value })}
              placeholder="aina@pam!discovery"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="source-token-secret">API token secret</Label>
            <Input
              id="source-token-secret"
              type="password"
              value={form.tokenSecret}
              onChange={(e) => setForm({ ...form, tokenSecret: e.target.value })}
              required
            />
          </div>
          {createSource.error instanceof Error ? (
            <Alert variant="destructive">
              <AlertDescription>{createSource.error.message}</AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter>
            <Button type="submit" disabled={createSource.isPending}>
              {createSource.isPending ? 'Saving…' : 'Add source'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function DiscoverySourcesPanel() {
  const { data: sources } = useDiscoverySources()
  const runSource = useRunDiscoverySource()
  const deleteSource = useDeleteDiscoverySource()
  const canManage = hasPermission('servers.manage')
  const [runningId, setRunningId] = useState<string | null>(null)

  return (
    <div className="rounded-lg border">
      <div className="flex items-center justify-between border-b px-4 py-2">
        <div>
          <h3 className="text-sm font-medium">Discovery sources</h3>
          <p className="text-xs text-muted-foreground">
            External systems Thewton enumerates for topology
          </p>
        </div>
        {canManage ? <AddSourceDialog /> : null}
      </div>
      <ul className="divide-y">
        {sources && sources.length > 0 ? (
          sources.map((source) => (
            <li key={source.id} className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">
                  {source.name} <span className="text-xs text-muted-foreground">({source.type})</span>
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {source.lastRunAt
                    ? `Last run ${new Date(source.lastRunAt).toLocaleString()} — ${source.lastRunStatus ?? ''}`
                    : 'Never run'}
                </p>
              </div>
              {canManage ? (
                <div className="flex shrink-0 gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={runningId === source.id}
                    onClick={() => {
                      setRunningId(source.id)
                      runSource.mutate(source.id, { onSettled: () => setRunningId(null) })
                    }}
                  >
                    {runningId === source.id ? 'Running…' : 'Run'}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-red-600 hover:text-red-700"
                    onClick={() => {
                      if (window.confirm(`Delete discovery source "${source.name}"?`)) {
                        deleteSource.mutate(source.id)
                      }
                    }}
                  >
                    Delete
                  </Button>
                </div>
              ) : null}
            </li>
          ))
        ) : (
          <li className="px-4 py-6 text-center text-sm text-muted-foreground">
            No discovery sources yet.
          </li>
        )}
      </ul>
    </div>
  )
}

export default function TopologyPage() {
  const { data: graph, isLoading } = useTopology()

  const counts = graph
    ? {
        servers: graph.nodes.filter((n) => n.type === 'SERVER').length,
        containers: graph.nodes.filter((n) => n.type === 'CONTAINER').length,
        vms: graph.nodes.filter((n) => n.type === 'VM').length,
        hypervisors: graph.nodes.filter((n) => n.type === 'HYPERVISOR').length,
      }
    : null

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Topology</h2>
        <p className="text-sm text-muted-foreground">
          {counts
            ? `${counts.servers} servers · ${counts.containers} containers · ${counts.vms} VMs · ${counts.hypervisors} hypervisors`
            : 'How servers, containers, VMs, and hypervisors relate.'}
        </p>
      </div>

      <div className="rounded-lg border">
        {isLoading ? (
          <div className="flex h-[520px] items-center justify-center text-sm text-muted-foreground">
            Loading topology…
          </div>
        ) : graph && graph.nodes.length > 0 ? (
          <TopologyGraphChart graph={graph} />
        ) : (
          <div className="flex h-[520px] items-center justify-center text-sm text-muted-foreground">
            No nodes yet. Add servers or run discovery to populate the graph.
          </div>
        )}
      </div>

      <DiscoverySourcesPanel />
    </div>
  )
}
