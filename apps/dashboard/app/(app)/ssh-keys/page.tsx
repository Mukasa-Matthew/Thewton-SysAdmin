'use client'

import { useState, type FormEvent } from 'react'
import { KeyRound, Plus } from 'lucide-react'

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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ApiError, hasPermission } from '@/lib/api'
import { useCreateSshKey, useDeleteSshKey, useSshKeys, type SshKey } from '@/lib/inventory'

function GenerateKeyDialog() {
  const canManage = hasPermission('servers.manage')
  const createKey = useCreateSshKey()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')

  if (!canManage) return null

  const submit = (event: FormEvent) => {
    event.preventDefault()
    createKey.mutate({ name: name.trim() }, { onSuccess: () => { setOpen(false); setName('') } })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="size-4" />
          Generate key
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Generate SSH key pair</DialogTitle>
          <DialogDescription>
            A new key pair is generated server-side. Only the public key and fingerprint are shown.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="key-name">Key name</Label>
            <Input
              id="key-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="deploy-key-prod"
              required
            />
          </div>
          {createKey.isError ? (
            <Alert variant="destructive">
              <AlertDescription>
                {createKey.error instanceof ApiError
                  ? createKey.error.message
                  : 'Failed to generate key'}
              </AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter>
            <Button type="submit" disabled={createKey.isPending}>
              {createKey.isPending ? 'Generating…' : 'Generate'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default function SshKeysPage() {
  const { data: keys, isLoading, isError } = useSshKeys()
  const deleteKey = useDeleteSshKey()
  const canManage = hasPermission('servers.manage')

  const displayKeys: SshKey[] = keys ?? []

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">SSH Keys</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Deployment keys for agentless server access — private keys are never displayed
          </p>
        </div>
        <GenerateKeyDialog />
      </div>

      <div className="rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Fingerprint</TableHead>
              <TableHead>Created</TableHead>
              {canManage ? <TableHead className="text-right">Actions</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell
                  colSpan={canManage ? 4 : 3}
                  className="py-12 text-center text-muted-foreground"
                >
                  Loading SSH keys…
                </TableCell>
              </TableRow>
            ) : displayKeys.length > 0 ? (
              displayKeys.map((key) => (
                <TableRow key={key.id}>
                  <TableCell className="font-medium">{key.name}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {key.fingerprint ?? '—'}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {new Date(key.createdAt).toLocaleDateString()}
                  </TableCell>
                  {canManage ? (
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive"
                        onClick={() => {
                          if (window.confirm(`Remove key "${key.name}"?`)) {
                            deleteKey.mutate(key.id)
                          }
                        }}
                      >
                        Remove
                      </Button>
                    </TableCell>
                  ) : null}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={canManage ? 4 : 3}>
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-primary/10">
                      <KeyRound className="size-6 text-primary" />
                    </div>
                    <p className="font-medium text-foreground">No SSH keys yet</p>
                    <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                      {isError
                        ? 'Could not reach the API. Generate a key when the backend is available.'
                        : 'Generate a deployment key to enable SSH-based server checks and automation.'}
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
