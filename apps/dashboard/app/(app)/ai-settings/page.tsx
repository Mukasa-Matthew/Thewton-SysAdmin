'use client'

import { useEffect, useState, type FormEvent } from 'react'
import {
  Bot,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  Star,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
import { Select } from '@/components/ui/select'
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
  useUpdateAiProvider,
  type AiProvider,
  type AiProviderType,
  type ProviderHealth,
} from '@/lib/ai'
import { cn } from '@/lib/utils'

const EMPTY_FIELDS = {
  host: '',
  port: '11434',
  model: '',
  apiKey: '',
  baseUrl: '',
  endpoint: '',
  deployment: '',
}

type ProviderFields = typeof EMPTY_FIELDS

function providerSummary(provider: AiProvider): string {
  const cfg = provider.config
  if (provider.type === 'OLLAMA') {
    const host = String(cfg.host ?? '—')
    const port = cfg.port != null ? String(cfg.port) : '11434'
    return `${host}:${port}`
  }
  if (provider.type === 'CUSTOM') return String(cfg.baseUrl ?? '—')
  if (provider.type === 'AZURE_OPENAI') return String(cfg.endpoint ?? '—')
  return 'API key configured'
}

function HealthBadge({ health }: { health?: ProviderHealth | null }) {
  if (!health) {
    return (
      <Badge variant="muted">
        <WifiOff className="size-3" />
        Unknown
      </Badge>
    )
  }

  const variant =
    health.status === 'online'
      ? 'success'
      : health.status === 'degraded'
        ? 'warning'
        : 'danger'

  const Icon = health.status === 'online' ? Wifi : WifiOff

  return (
    <Badge variant={variant}>
      <Icon className="size-3" />
      {health.status}
      {health.latencyMs != null ? ` · ${health.latencyMs}ms` : ''}
    </Badge>
  )
}

function ProviderFormFields({
  type,
  fields,
  onChange,
  apiKeyOptional,
}: {
  type: AiProviderType
  fields: ProviderFields
  onChange: (patch: Partial<ProviderFields>) => void
  apiKeyOptional?: boolean
}) {
  return (
    <>
      {type === 'OLLAMA' ? (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="ai-host">Host / IP address</Label>
            <Input
              id="ai-host"
              value={fields.host}
              onChange={(e) => onChange({ host: e.target.value })}
              placeholder="http://10.0.0.15 or http://192.168.1.50"
              required
            />
            <p className="text-xs text-muted-foreground">
              Include the scheme (http/https). Do not append the port here.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ai-port">Port</Label>
            <Input
              id="ai-port"
              value={fields.port}
              onChange={(e) => onChange({ port: e.target.value })}
              placeholder="11434"
              inputMode="numeric"
              required
            />
          </div>
        </>
      ) : null}

      {type === 'CUSTOM' ? (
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
      ) : null}

      {type === 'AZURE_OPENAI' ? (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="ai-endpoint">Azure endpoint</Label>
            <Input
              id="ai-endpoint"
              value={fields.endpoint}
              onChange={(e) => onChange({ endpoint: e.target.value })}
              placeholder="https://example.openai.azure.com"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ai-deployment">Deployment name</Label>
            <Input
              id="ai-deployment"
              value={fields.deployment}
              onChange={(e) => onChange({ deployment: e.target.value })}
              required
            />
          </div>
        </>
      ) : null}

      {type !== 'OLLAMA' ? (
        <div className="space-y-1.5">
          <Label htmlFor="ai-key">API key</Label>
          <Input
            id="ai-key"
            type="password"
            autoComplete="off"
            value={fields.apiKey}
            onChange={(e) => onChange({ apiKey: e.target.value })}
            placeholder={apiKeyOptional ? 'Leave blank to keep existing key' : 'sk-…'}
            required={!apiKeyOptional && type !== 'CUSTOM'}
          />
          <p className="text-xs text-muted-foreground">
            Stored encrypted at rest. Never shown again after save.
          </p>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="ai-model">Model</Label>
        <Input
          id="ai-model"
          value={fields.model}
          onChange={(e) => onChange({ model: e.target.value })}
          placeholder={
            type === 'OLLAMA'
              ? 'llama3'
              : type === 'OPENAI'
                ? 'gpt-4o'
                : type === 'ANTHROPIC'
                  ? 'claude-sonnet-4'
                  : type === 'GEMINI'
                    ? 'gemini-2.0-flash'
                    : 'model identifier'
          }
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
  const [fields, setFields] = useState<ProviderFields>(EMPTY_FIELDS)
  const [makeDefault, setMakeDefault] = useState(false)
  const [testResult, setTestResult] = useState<string | null>(null)

  const reset = () => {
    setName('')
    setType('OLLAMA')
    setFields(EMPTY_FIELDS)
    setMakeDefault(false)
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
              : (health.message ?? health.status),
          ),
        onError: (error) =>
          setTestResult(error instanceof ApiError ? error.message : 'Connection failed'),
      },
    )
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    create.mutate(
      {
        type,
        name: name.trim(),
        isDefault: makeDefault,
        config: config(),
      },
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
        <Button size="sm">
          <Plus className="size-4" />
          Add provider
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add AI provider</DialogTitle>
          <DialogDescription>
            Bring your own model — Ollama on your LAN, OpenAI / Anthropic / Gemini cloud keys, Azure,
            or a custom OpenAI-compatible endpoint. Credentials are encrypted at rest.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="ai-name">Display name</Label>
            <Input
              id="ai-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Primary Ollama"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ai-type">Provider type</Label>
            <Select
              id="ai-type"
              value={type}
              onChange={(e) => {
                setType(e.target.value as AiProviderType)
                setTestResult(null)
              }}
            >
              {AI_PROVIDER_TYPES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </Select>
          </div>
          <ProviderFormFields
            type={type}
            fields={fields}
            onChange={(patch) => setFields((prev) => ({ ...prev, ...patch }))}
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={makeDefault}
              onChange={(e) => setMakeDefault(e.target.checked)}
              className="size-4 rounded border-border"
            />
            Set as default provider for Explain / Memory
          </label>
          {testResult ? (
            <Alert>
              <AlertDescription>{testResult}</AlertDescription>
            </Alert>
          ) : null}
          {create.isError ? (
            <Alert variant="destructive">
              <AlertDescription>
                {create.error instanceof ApiError
                  ? create.error.message
                  : 'Failed to save provider'}
              </AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={onTest} disabled={test.isPending}>
              {test.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              {test.isPending ? 'Testing…' : 'Test connection'}
            </Button>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              {create.isPending ? 'Saving…' : 'Save provider'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function EditProviderDialog({
  provider,
  open,
  onOpenChange,
}: {
  provider: AiProvider | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const update = useUpdateAiProvider()
  const test = useTestAiProvider()
  const [name, setName] = useState('')
  const [fields, setFields] = useState<ProviderFields>(EMPTY_FIELDS)
  const [testResult, setTestResult] = useState<string | null>(null)

  useEffect(() => {
    if (!open || !provider) return
    const cfg = provider.config
    setName(provider.name)
    setFields({
      host: String(cfg.host ?? ''),
      port: String(cfg.port ?? '11434'),
      model: String(cfg.model ?? ''),
      apiKey: '',
      baseUrl: String(cfg.baseUrl ?? ''),
      endpoint: String(cfg.endpoint ?? ''),
      deployment: String(cfg.deployment ?? ''),
    })
    setTestResult(null)
    update.reset()
    test.reset()
    // Only re-sync when the dialog opens onto a provider.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, provider?.id])

  const config = () => {
    if (!provider) return {}
    const built = buildProviderConfig(provider.type, fields)
    if (provider.type !== 'OLLAMA' && !fields.apiKey) {
      const { apiKey: _omit, ...rest } = built as Record<string, unknown> & { apiKey?: string }
      return rest
    }
    return built
  }

  const onTest = () => {
    if (!provider) return
    if (provider.type !== 'OLLAMA' && !fields.apiKey) {
      test.mutate(
        { id: provider.id },
        {
          onSuccess: (health) =>
            setTestResult(
              health.status === 'online'
                ? `Connected${health.latencyMs != null ? ` (${health.latencyMs} ms)` : ''}`
                : (health.message ?? health.status),
            ),
          onError: (error) =>
            setTestResult(error instanceof ApiError ? error.message : 'Connection failed'),
        },
      )
      return
    }
    test.mutate(
      { type: provider.type, config: buildProviderConfig(provider.type, fields) },
      {
        onSuccess: (health) =>
          setTestResult(
            health.status === 'online'
              ? `Connected${health.latencyMs != null ? ` (${health.latencyMs} ms)` : ''}`
              : (health.message ?? health.status),
          ),
        onError: (error) =>
          setTestResult(error instanceof ApiError ? error.message : 'Connection failed'),
      },
    )
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!provider) return
    update.mutate(
      { id: provider.id, name: name.trim(), config: config() },
      { onSuccess: () => onOpenChange(false) },
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit AI provider</DialogTitle>
          <DialogDescription>
            Update connection details for {provider?.name}. Leave API key blank to keep the
            existing secret.
          </DialogDescription>
        </DialogHeader>
        {provider ? (
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-ai-name">Display name</Label>
              <Input
                id="edit-ai-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm">
              <span className="text-muted-foreground">Type:</span>{' '}
              <span className="font-medium">{provider.type.replaceAll('_', ' ')}</span>
            </div>
            <ProviderFormFields
              type={provider.type}
              fields={fields}
              apiKeyOptional
              onChange={(patch) => setFields((prev) => ({ ...prev, ...patch }))}
            />
            {testResult ? (
              <Alert>
                <AlertDescription>{testResult}</AlertDescription>
              </Alert>
            ) : null}
            {update.isError ? (
              <Alert variant="destructive">
                <AlertDescription>
                  {update.error instanceof ApiError
                    ? update.error.message
                    : 'Failed to update provider'}
                </AlertDescription>
              </Alert>
            ) : null}
            <DialogFooter className="gap-2 sm:gap-0">
              <Button type="button" variant="outline" onClick={onTest} disabled={test.isPending}>
                {test.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
                Test connection
              </Button>
              <Button type="submit" disabled={update.isPending}>
                {update.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
                Save changes
              </Button>
            </DialogFooter>
          </form>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

export default function AiSettingsPage() {
  const canManage = hasPermission('settings.manage')
  const { data: providers, isLoading, isError, error } = useAiProviders(canManage)
  const { data: defaultHealth } = useAiProviderHealth(canManage)
  const setDefault = useSetDefaultAiProvider()
  const remove = useDeleteAiProvider()
  const testProvider = useTestAiProvider()
  const [rowMessage, setRowMessage] = useState<string | null>(null)
  const [editing, setEditing] = useState<AiProvider | null>(null)

  if (!canManage) {
    return (
      <Alert>
        <AlertDescription>
          You need the <code className="text-xs">settings.manage</code> permission to configure AI
          providers.
        </AlertDescription>
      </Alert>
    )
  }

  const testSaved = (provider: AiProvider) => {
    testProvider.mutate(
      { id: provider.id },
      {
        onSuccess: (result) =>
          setRowMessage(
            `${provider.name}: ${result.status}${result.latencyMs != null ? ` (${result.latencyMs} ms)` : ''}`,
          ),
        onError: (err) =>
          setRowMessage(err instanceof ApiError ? err.message : 'Test failed'),
      },
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">AI Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Configure LLM providers for alert explanation and incident analysis. Bring your own
            API key or point at a local Ollama host.
          </p>
        </div>
        <AddProviderDialog />
      </div>

      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div>
            <p className="text-sm font-medium">Default provider health</p>
            <p className="text-xs text-muted-foreground">
              {defaultHealth?.message ?? 'Periodic connectivity check against the default provider'}
            </p>
          </div>
          <HealthBadge health={defaultHealth} />
        </CardContent>
      </Card>

      {rowMessage ? (
        <Alert>
          <AlertDescription>{rowMessage}</AlertDescription>
        </Alert>
      ) : null}

      {isError ? (
        <Alert variant="destructive">
          <AlertDescription>
            {error instanceof ApiError
              ? error.message
              : 'Could not load providers. Check that you are signed in.'}
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Configured providers</CardTitle>
          <CardDescription>
            Ollama needs host + port. Cloud providers need an API key and model. Custom endpoints
            need a base URL.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Endpoint / model</TableHead>
                <TableHead>Default</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                    Loading providers…
                  </TableCell>
                </TableRow>
              ) : providers && providers.length > 0 ? (
                providers.map((provider) => (
                  <TableRow key={provider.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="flex size-8 items-center justify-center rounded-md bg-primary/10">
                          <Bot className="size-4 text-primary" />
                        </div>
                        <span className="font-medium">{provider.name}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{provider.type.replaceAll('_', ' ')}</Badge>
                    </TableCell>
                    <TableCell className="max-w-[240px]">
                      <p className="truncate text-sm text-muted-foreground">
                        {providerSummary(provider)}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        Model:{' '}
                        {String(provider.config.model ?? provider.config.deployment ?? '—')}
                      </p>
                    </TableCell>
                    <TableCell>
                      {provider.isDefault ? (
                        <Badge variant="default">
                          <Star className="size-3" />
                          Default
                        </Badge>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={setDefault.isPending}
                          onClick={() => setDefault.mutate(provider.id)}
                        >
                          {setDefault.isPending ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            <CheckCircle2 className="size-4" />
                          )}
                          Make default
                        </Button>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={testProvider.isPending}
                          onClick={() => testSaved(provider)}
                        >
                          Test
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setEditing(provider)}
                        >
                          <Pencil className="size-3.5" />
                          Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className={cn('text-danger hover:text-danger')}
                          disabled={remove.isPending}
                          onClick={() => {
                            if (
                              confirm(
                                `Delete provider “${provider.name}”? Alert explanation will stop using it.`,
                              )
                            ) {
                              remove.mutate(provider.id)
                            }
                          }}
                        >
                          <Trash2 className="size-3.5" />
                          Delete
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={5} className="py-12 text-center">
                    <p className="text-sm font-medium text-foreground">No AI providers yet</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Add Ollama (host + port), a cloud provider (API key), Azure, or a custom
                      enterprise endpoint.
                    </p>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <EditProviderDialog
        provider={editing}
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null)
        }}
      />
    </div>
  )
}
