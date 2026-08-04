import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'

import { hasPermission } from '@/lib/api'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import {
  useCheckServer,
  useCreateGroup,
  useCreateServer,
  useCreateTag,
  useDeleteGroup,
  useDeleteServer,
  useDeleteTag,
  useGroups,
  useServers,
  useSshKeys,
  useTags,
  useUpdateServer,
  type Server,
  type ServerStatus,
} from '@/lib/inventory'

const STATUS_STYLES: Record<ServerStatus, string> = {
  REACHABLE: 'bg-emerald-100 text-emerald-800',
  UNREACHABLE: 'bg-red-100 text-red-800',
  UNKNOWN: 'bg-slate-100 text-slate-600',
}

function StatusBadge({ status }: { status: ServerStatus }) {
  return <Badge className={STATUS_STYLES[status]}>{status.toLowerCase()}</Badge>
}

interface ServerFormState {
  name: string
  hostname: string
  port: string
  sshUsername: string
  description: string
  groupId: string
  sshKeyId: string
  tagIds: string[]
  monitoringEnabled: boolean
  nodeExporterPort: string
}

const EMPTY_FORM: ServerFormState = {
  name: '',
  hostname: '',
  port: '22',
  sshUsername: '',
  description: '',
  groupId: '',
  sshKeyId: '',
  tagIds: [],
  monitoringEnabled: true,
  nodeExporterPort: '9100',
}

function formFromServer(server: Server): ServerFormState {
  return {
    name: server.name,
    hostname: server.hostname,
    port: String(server.port),
    sshUsername: server.sshUsername ?? '',
    description: server.description ?? '',
    groupId: server.groupId ?? '',
    sshKeyId: server.sshKeyId ?? '',
    tagIds: server.tags.map((tag) => tag.id),
    monitoringEnabled: server.monitoringEnabled,
    nodeExporterPort: String(server.nodeExporterPort),
  }
}

function ServerDialog({
  title,
  initial,
  submitLabel,
  pending,
  error,
  onSubmit,
  open,
  onOpenChange,
  trigger,
}: {
  title: string
  initial: ServerFormState
  submitLabel: string
  pending: boolean
  error: string | null
  onSubmit: (form: ServerFormState) => void
  open: boolean
  onOpenChange: (open: boolean) => void
  trigger?: React.ReactNode
}) {
  const [form, setForm] = useState<ServerFormState>(initial)
  const { data: groups } = useGroups()
  const { data: tags } = useTags()
  const { data: sshKeys } = useSshKeys()

  const set = (patch: Partial<ServerFormState>) => setForm((prev) => ({ ...prev, ...patch }))

  const toggleTag = (tagId: string) =>
    set({
      tagIds: form.tagIds.includes(tagId)
        ? form.tagIds.filter((id) => id !== tagId)
        : [...form.tagIds, tagId],
    })

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit(form)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (next) {
          setForm(initial)
        }
      }}
    >
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Servers are reached over SSH using the selected key for agentless checks.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="server-name">Name</Label>
              <Input
                id="server-name"
                value={form.name}
                onChange={(e) => set({ name: e.target.value })}
                placeholder="db-01"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="server-hostname">Hostname / IP</Label>
              <Input
                id="server-hostname"
                value={form.hostname}
                onChange={(e) => set({ hostname: e.target.value })}
                placeholder="10.0.0.20"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="server-port">SSH port</Label>
              <Input
                id="server-port"
                type="number"
                min={1}
                max={65535}
                value={form.port}
                onChange={(e) => set({ port: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="server-user">SSH username</Label>
              <Input
                id="server-user"
                value={form.sshUsername}
                onChange={(e) => set({ sshUsername: e.target.value })}
                placeholder="aina"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="server-group">Group</Label>
              <select
                id="server-group"
                className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
                value={form.groupId}
                onChange={(e) => set({ groupId: e.target.value })}
              >
                <option value="">No group</option>
                {groups?.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="server-key">SSH key</Label>
              <select
                id="server-key"
                className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
                value={form.sshKeyId}
                onChange={(e) => set({ sshKeyId: e.target.value })}
              >
                <option value="">No key</option>
                {sshKeys?.map((key) => (
                  <option key={key.id} value={key.id}>
                    {key.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center gap-2 pt-5">
              <input
                id="server-monitoring"
                type="checkbox"
                checked={form.monitoringEnabled}
                onChange={(e) => set({ monitoringEnabled: e.target.checked })}
                className="h-4 w-4 accent-indigo-600"
              />
              <Label htmlFor="server-monitoring">Collect metrics (node exporter)</Label>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="server-exporter-port">Node exporter port</Label>
              <Input
                id="server-exporter-port"
                type="number"
                min={1}
                max={65535}
                value={form.nodeExporterPort}
                onChange={(e) => set({ nodeExporterPort: e.target.value })}
                disabled={!form.monitoringEnabled}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="server-description">Description</Label>
            <Textarea
              id="server-description"
              value={form.description}
              onChange={(e) => set({ description: e.target.value })}
              placeholder="What runs on this server?"
              rows={2}
            />
          </div>
          {tags && tags.length > 0 ? (
            <div className="space-y-1.5">
              <Label>Tags</Label>
              <div className="flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => toggleTag(tag.id)}
                    className={
                      form.tagIds.includes(tag.id)
                        ? 'rounded-full bg-indigo-600 px-3 py-1 text-xs font-medium text-white'
                        : 'rounded-full border px-3 py-1 text-xs font-medium text-muted-foreground hover:border-indigo-400'
                    }
                  >
                    {tag.name}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {error ? (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending ? 'Saving…' : submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function ManageGroupsDialog() {
  const { data: groups } = useGroups()
  const createGroup = useCreateGroup()
  const deleteGroup = useDeleteGroup()
  const [name, setName] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) return
    createGroup.mutate({ name: name.trim() }, { onSuccess: () => setName('') })
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          Groups
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Server groups</DialogTitle>
          <DialogDescription>Organize servers by environment, site, or role.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex gap-2">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="New group name"
          />
          <Button type="submit" disabled={createGroup.isPending}>
            Add
          </Button>
        </form>
        <ul className="space-y-2">
          {groups?.map((group) => (
            <li key={group.id} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
              <span>{group.name}</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => deleteGroup.mutate(group.id)}
                className="text-red-600 hover:text-red-700"
              >
                Remove
              </Button>
            </li>
          ))}
          {groups?.length === 0 ? (
            <li className="text-sm text-muted-foreground">No groups yet.</li>
          ) : null}
        </ul>
      </DialogContent>
    </Dialog>
  )
}

function ManageTagsDialog() {
  const { data: tags } = useTags()
  const createTag = useCreateTag()
  const deleteTag = useDeleteTag()
  const [name, setName] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) return
    createTag.mutate({ name: name.trim() }, { onSuccess: () => setName('') })
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          Tags
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Tags</DialogTitle>
          <DialogDescription>Label servers for filtering and automation.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex gap-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="New tag name" />
          <Button type="submit" disabled={createTag.isPending}>
            Add
          </Button>
        </form>
        <ul className="space-y-2">
          {tags?.map((tag) => (
            <li key={tag.id} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
              <span>{tag.name}</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => deleteTag.mutate(tag.id)}
                className="text-red-600 hover:text-red-700"
              >
                Remove
              </Button>
            </li>
          ))}
          {tags?.length === 0 ? <li className="text-sm text-muted-foreground">No tags yet.</li> : null}
        </ul>
      </DialogContent>
    </Dialog>
  )
}

export default function ServersPage() {
  const { data: servers, isLoading } = useServers()
  const createServer = useCreateServer()
  const updateServer = useUpdateServer()
  const deleteServer = useDeleteServer()
  const checkServer = useCheckServer()
  const canManage = hasPermission('servers.manage')

  const [addOpen, setAddOpen] = useState(false)
  const [editing, setEditing] = useState<Server | null>(null)
  const [checkingId, setCheckingId] = useState<string | null>(null)
  const [checkMessage, setCheckMessage] = useState<string | null>(null)

  const toPayload = (form: ServerFormState) => ({
    name: form.name.trim(),
    hostname: form.hostname.trim(),
    port: Number.parseInt(form.port, 10) || 22,
    sshUsername: form.sshUsername.trim() || undefined,
    description: form.description.trim() || undefined,
    groupId: form.groupId || null,
    sshKeyId: form.sshKeyId || null,
    tagIds: form.tagIds,
    monitoringEnabled: form.monitoringEnabled,
    nodeExporterPort: Number.parseInt(form.nodeExporterPort, 10) || 9100,
  })

  const runCheck = (server: Server) => {
    setCheckingId(server.id)
    setCheckMessage(null)
    checkServer.mutate(server.id, {
      onSuccess: (result) => {
        setCheckMessage(
          result.reachable
            ? `${server.name} is reachable (${result.server.osName ?? 'unknown OS'}).`
            : `${server.name} is unreachable: ${result.error ?? 'connection failed'}`,
        )
      },
      onError: (error) => {
        setCheckMessage(error instanceof Error ? error.message : 'Check failed')
      },
      onSettled: () => setCheckingId(null),
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Servers</h2>
          <p className="text-sm text-muted-foreground">
            Infrastructure inventory with SSH-based reachability and OS detection.
          </p>
        </div>
        {canManage ? (
          <div className="flex items-center gap-2">
            <ManageGroupsDialog />
            <ManageTagsDialog />
            <ServerDialog
              title="Add server"
              initial={EMPTY_FORM}
              submitLabel="Add server"
              pending={createServer.isPending}
              error={createServer.error instanceof Error ? createServer.error.message : null}
              open={addOpen}
              onOpenChange={(next) => {
                setAddOpen(next)
                if (next) createServer.reset()
              }}
              trigger={<Button size="sm">Add server</Button>}
              onSubmit={(form) =>
                createServer.mutate(toPayload(form), { onSuccess: () => setAddOpen(false) })
              }
            />
          </div>
        ) : null}
      </div>

      {checkMessage ? (
        <Alert>
          <AlertDescription>{checkMessage}</AlertDescription>
        </Alert>
      ) : null}

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Hostname</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>OS</TableHead>
              <TableHead>Group</TableHead>
              <TableHead>Tags</TableHead>
              {canManage ? <TableHead className="text-right">Actions</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                  Loading servers…
                </TableCell>
              </TableRow>
            ) : servers && servers.length > 0 ? (
              servers.map((server) => (
                <TableRow key={server.id}>
                  <TableCell className="font-medium">
                    <Link to={`/servers/${server.id}`} className="text-indigo-600 hover:underline">
                      {server.name}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {server.hostname}
                    {server.port !== 22 ? `:${server.port}` : ''}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={server.status} />
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {server.osName
                      ? `${server.osName} ${server.osVersion ?? ''}`.trim()
                      : '—'}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {server.group?.name ?? '—'}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {server.tags.length > 0
                        ? server.tags.map((tag) => (
                            <Badge key={tag.id} variant="secondary">
                              {tag.name}
                            </Badge>
                          ))
                        : '—'}
                    </div>
                  </TableCell>
                  {canManage ? (
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={checkingId === server.id}
                          onClick={() => runCheck(server)}
                        >
                          {checkingId === server.id ? 'Checking…' : 'Check'}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setEditing(server)}>
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:text-red-700"
                          onClick={() => {
                            if (window.confirm(`Remove server "${server.name}"?`)) {
                              deleteServer.mutate(server.id)
                            }
                          }}
                        >
                          Remove
                        </Button>
                      </div>
                    </TableCell>
                  ) : null}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                  No servers yet. {canManage ? 'Add your first server to get started.' : ''}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {editing ? (
        <ServerDialog
          key={editing.id}
          title={`Edit ${editing.name}`}
          initial={formFromServer(editing)}
          submitLabel="Save changes"
          pending={updateServer.isPending}
          error={updateServer.error instanceof Error ? updateServer.error.message : null}
          open
          onOpenChange={(next) => {
            if (!next) {
              setEditing(null)
              updateServer.reset()
            }
          }}
          onSubmit={(form) =>
            updateServer.mutate(
              { id: editing.id, ...toPayload(form) },
              { onSuccess: () => setEditing(null) },
            )
          }
        />
      ) : null}
    </div>
  )
}
