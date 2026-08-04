import { useState, type FormEvent } from 'react'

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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ApiError, hasPermission } from '@/lib/api'
import {
  AI_PROVIDER_TYPES,
  buildProviderConfig,
  useAiProviderHealth,
  useAiProviders,
  useCreateAiProvider,
  useDeleteAiProvider,
  useSetDefaultAiProvider,
  useTestAiProvider,
  type AiProvider,
  type AiProviderType,
} from '@/lib/ai'

const EMPTY_FIELDS = {
  host: '',
  port: '11434',
  model: '',
  apiKey: '',
  baseUrl: '',
  endpoint: '',
  deployment: '',
}

function ProviderFormFields({
  type,
  fields,
  onChange,
}: {
  type: AiProviderType
  fields: typeof EMPTY_FIELDS
  onChange: (patch: Partial<typeof EMPTY_FIELDS>) => void
}) {
  return (
    <>
      {type === 'OLLAMA' && (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="ai-host">Host URL</Label>
            <Input
              id="ai-host"
              value={fields.host}
              onChange={(e) => onChange({ host: e.target.value })}
              placeholder="http://10.0.0.15"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ai-port">Port</Label>
            <Input
              id="ai-port"
              value={fields.port}
              onChange={(e) => onChange({ port: e.target.value })}
            />
          </div>
        </>
      )}

      {type === 'CUSTOM' && (
        <div className="space-y-1.5">
          <Label htmlFor="ai-base-url">Base URL</Label>
          <Input
            id="ai-base-url"
            value={fields.baseUrl}
            onChange={(e) => onChange({ baseUrl: e.target.value })}
            placeholder="https://ai.internal.example/v1"
            required
          />
        </div>
      )}

      {type === 'AZURE_OPENAI' && (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="ai-endpoint">Endpoint</Label>
            <Input
              id="ai-endpoint"
              value={fields.endpoint}
              onChange={(e) => onChange({ endpoint: e.target.value })}
              placeholder="https://example.openai.azure.com"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ai-deployment">Deployment</Label>
            <Input
              id="ai-deployment"
              value={fields.deployment}
              onChange={(e) => onChange({ deployment: e.target.value })}
              required
            />
          </div>
        </>
      )}

      {type !== 'OLLAMA' && (
        <div className="space-y-1.5">
          <Label htmlFor="ai-key">API key</Label>
          <Input
            id="ai-key"
            type="password"
            value={fields.apiKey}
            onChange={(e) => onChange({ apiKey: e.target.value })}
            required={type !== 'CUSTOM'}
          />
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="ai-model">Model</Label>
        <Input
          id="ai-model"
          value={fields.model}
          onChange={(e) => onChange({ model: e.target.value })}
          placeholder={type === 'OLLAMA' ? 'llama3' : 'model identifier'}
          required={type !== 'AZURE_OPENAI'}
        />
      </div>
    </>
  )
}

function AddProviderDialog() {
  const create = useCreateAiProvider()
  const test = useTestAiProvider()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [type, setType] = useState<AiProviderType>('OLLAMA')
  const [fields, setFields] = useState(EMPTY_FIELDS)
  const [testResult, setTestResult] = useState<string | null>(null)

  const reset = () => {
    setName('')
    setType('OLLAMA')
    setFields(EMPTY_FIELDS)
    setTestResult(null)
    create.reset()
    test.reset()
  }

  const config = () => buildProviderConfig(type, fields)

  const onTest = () => {
    test.mutate(
      { type, config: config() },
      {
        onSuccess: (health) =>
          setTestResult(
            health.status === 'online'
              ? `Connected${health.latencyMs != null ? ` (${health.latencyMs} ms)` : ''}`
              : health.message ?? health.status,
          ),
        onError: (error) =>
          setTestResult(error instanceof ApiError ? error.message : 'Connection failed'),
      },
    )
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    create.mutate(
      { type, name: name.trim(), config: config() },
      { onSuccess: () => setOpen(false) },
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
        <Button size="sm">Add provider</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add AI provider</DialogTitle>
          <DialogDescription>
            Thewton calls a single abstract provider interface. Credentials are encrypted at rest.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="ai-name">Name</Label>
            <Input
              id="ai-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Primary Ollama"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>Provider</Label>
            <Select value={type} onValueChange={(value) => setType(value as AiProviderType)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {AI_PROVIDER_TYPES.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <ProviderFormFields
            type={type}
            fields={fields}
            onChange={(patch) => setFields((prev) => ({ ...prev, ...patch }))}
          />
          {testResult ? (
            <Alert>
              <AlertDescription>{testResult}</AlertDescription>
            </Alert>
          ) : null}
          {create.isError ? (
            <Alert variant="destructive">
              <AlertDescription>
                {create.error instanceof ApiError ? create.error.message : 'Failed to save provider'}
              </AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={onTest} disabled={test.isPending}>
              {test.isPending ? 'Testing…' : 'Test Connection'}
            </Button>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function HealthBadge({ status }: { status: string }) {
  const styles =
    status === 'online'
      ? 'bg-emerald-100 text-emerald-800'
      : status === 'degraded'
        ? 'bg-amber-100 text-amber-800'
        : 'bg-red-100 text-red-800'

  return <Badge className={styles}>{status}</Badge>
}

export default function AiSettingsPage() {
  const canManage = hasPermission('settings.manage')
  const { data: providers, isLoading } = useAiProviders(canManage)
  const { data: health } = useAiProviderHealth(canManage)
  const setDefault = useSetDefaultAiProvider()
  const remove = useDeleteAiProvider()
  const test = useTestAiProvider()
  const [rowMessage, setRowMessage] = useState<string | null>(null)

  if (!canManage) {
    return (
      <Alert>
        <AlertDescription>You need the settings.manage permission to configure AI providers.</AlertDescription>
      </Alert>
    )
  }

  const testSaved = (provider: AiProvider) => {
    test.mutate(
      { id: provider.id },
      {
        onSuccess: (result) =>
          setRowMessage(
            `${provider.name}: ${result.status}${result.latencyMs != null ? ` (${result.latencyMs} ms)` : ''}`,
          ),
        onError: (error) =>
          setRowMessage(error instanceof ApiError ? error.message : 'Test failed'),
      },
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">AI Settings</h2>
          <p className="text-sm text-muted-foreground">
            Bring your own AI. Thewton never hardcodes a single model backend.
          </p>
        </div>
        <AddProviderDialog />
      </div>

      <div className="flex items-center gap-3 text-sm">
        <span className="text-muted-foreground">Default provider health</span>
        {health ? <HealthBadge status={health.status} /> : <span className="text-muted-foreground">…</span>}
        {health?.message ? (
          <span className="text-muted-foreground">{health.message}</span>
        ) : null}
      </div>

      {rowMessage ? (
        <Alert>
          <AlertDescription>{rowMessage}</AlertDescription>
        </Alert>
      ) : null}

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Model</TableHead>
              <TableHead>Default</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                  Loading providers…
                </TableCell>
              </TableRow>
            ) : providers && providers.length > 0 ? (
              providers.map((provider) => (
                <TableRow key={provider.id}>
                  <TableCell className="font-medium">{provider.name}</TableCell>
                  <TableCell>{provider.type}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {String(provider.config.model ?? provider.config.deployment ?? '—')}
                  </TableCell>
                  <TableCell>
                    {provider.isDefault ? (
                      <Badge className="bg-indigo-100 text-indigo-800">default</Badge>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={setDefault.isPending}
                        onClick={() => setDefault.mutate(provider.id)}
                      >
                        Make default
                      </Button>
                    )}
                  </TableCell>
                  <TableCell className="space-x-2 text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={test.isPending}
                      onClick={() => testSaved(provider)}
                    >
                      Test
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={remove.isPending}
                      onClick={() => {
                        if (confirm(`Delete provider “${provider.name}”?`)) {
                          remove.mutate(provider.id)
                        }
                      }}
                    >
                      Delete
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                  No AI providers yet. Add Ollama, a cloud provider, or a custom endpoint.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
