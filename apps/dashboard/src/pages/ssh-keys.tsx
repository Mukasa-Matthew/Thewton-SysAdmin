import { useState, type FormEvent } from 'react'

import { hasPermission } from '@/lib/api'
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
import { Textarea } from '@/components/ui/textarea'
import { useCreateSshKey, useDeleteSshKey, useSshKeys, type SshKey } from '@/lib/inventory'

function AddKeyDialog() {
  const createKey = useCreateSshKey()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [mode, setMode] = useState<'generate' | 'paste'>('generate')
  const [privateKey, setPrivateKey] = useState('')
  const [created, setCreated] = useState<SshKey | null>(null)

  const reset = () => {
    setName('')
    setMode('generate')
    setPrivateKey('')
    setCreated(null)
    createKey.reset()
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    createKey.mutate(
      { name: name.trim(), privateKey: mode === 'paste' ? privateKey : undefined },
      { onSuccess: (key) => setCreated(key) },
    )
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) reset()
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm">Add SSH key</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        {created ? (
          <>
            <DialogHeader>
              <DialogTitle>Key created</DialogTitle>
              <DialogDescription>
                Add this public key to <code>~/.ssh/authorized_keys</code> on every server you
                want Thewton to reach. The private key stays encrypted in Thewton and is never shown.
              </DialogDescription>
            </DialogHeader>
            {created.publicKey ? (
              <div className="space-y-2">
                <Textarea readOnly value={created.publicKey} rows={4} className="font-mono text-xs" />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigator.clipboard.writeText(created.publicKey ?? '')}
                >
                  Copy public key
                </Button>
              </div>
            ) : null}
            <DialogFooter>
              <Button onClick={() => setOpen(false)}>Done</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Add SSH key</DialogTitle>
              <DialogDescription>
                Generate a new ed25519 keypair or paste an existing private key. Keys are stored
                encrypted with AES-256-GCM.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="key-name">Name</Label>
                <Input
                  id="key-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="aina-agentless"
                  required
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setMode('generate')}
                  className={
                    mode === 'generate'
                      ? 'rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white'
                      : 'rounded-md border px-3 py-1.5 text-xs font-medium text-muted-foreground'
                  }
                >
                  Generate new keypair
                </button>
                <button
                  type="button"
                  onClick={() => setMode('paste')}
                  className={
                    mode === 'paste'
                      ? 'rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white'
                      : 'rounded-md border px-3 py-1.5 text-xs font-medium text-muted-foreground'
                  }
                >
                  Paste private key
                </button>
              </div>
              {mode === 'paste' ? (
                <div className="space-y-1.5">
                  <Label htmlFor="key-material">Private key (PEM / OpenSSH)</Label>
                  <Textarea
                    id="key-material"
                    value={privateKey}
                    onChange={(e) => setPrivateKey(e.target.value)}
                    rows={6}
                    className="font-mono text-xs"
                    placeholder="-----BEGIN OPENSSH PRIVATE KEY-----"
                    required
                  />
                </div>
              ) : null}
              {createKey.error instanceof Error ? (
                <Alert variant="destructive">
                  <AlertDescription>{createKey.error.message}</AlertDescription>
                </Alert>
              ) : null}
              <DialogFooter>
                <Button type="submit" disabled={createKey.isPending}>
                  {createKey.isPending ? 'Saving…' : mode === 'generate' ? 'Generate key' : 'Save key'}
                </Button>
              </DialogFooter>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

export default function SshKeysPage() {
  const { data: keys, isLoading } = useSshKeys()
  const deleteKey = useDeleteSshKey()
  const canManage = hasPermission('servers.manage')

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">SSH keys</h2>
          <p className="text-sm text-muted-foreground">
            Credentials Thewton uses for agentless server checks. Private keys are encrypted at rest.
          </p>
        </div>
        {canManage ? <AddKeyDialog /> : null}
      </div>

      <div className="rounded-lg border">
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
                <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                  Loading keys…
                </TableCell>
              </TableRow>
            ) : keys && keys.length > 0 ? (
              keys.map((key) => (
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
                        className="text-red-600 hover:text-red-700"
                        onClick={() => {
                          if (window.confirm(`Delete SSH key "${key.name}"?`)) {
                            deleteKey.mutate(key.id)
                          }
                        }}
                      >
                        Delete
                      </Button>
                    </TableCell>
                  ) : null}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                  No SSH keys yet. {canManage ? 'Generate one to enable agentless checks.' : ''}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
