'use client'

import { Bot, CheckCircle2, Loader2, Star, Wifi, WifiOff } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  useAiProviderHealth,
  useAiProviders,
  useSetDefaultAiProvider,
  useTestAiProvider,
  type AiProvider,
  type ProviderHealth,
} from '@/lib/ai'
import { cn } from '@/lib/utils'

const MOCK_PROVIDERS: AiProvider[] = [
  {
    id: 'mock-openai',
    type: 'OPENAI',
    name: 'OpenAI GPT-4o',
    isDefault: true,
    createdAt: '2026-01-15T00:00:00Z',
    config: { model: 'gpt-4o' },
  },
  {
    id: 'mock-anthropic',
    type: 'ANTHROPIC',
    name: 'Anthropic Claude',
    isDefault: false,
    createdAt: '2026-02-01T00:00:00Z',
    config: { model: 'claude-sonnet-4' },
  },
  {
    id: 'mock-gemini',
    type: 'GEMINI',
    name: 'Google Gemini',
    isDefault: false,
    createdAt: '2026-03-10T00:00:00Z',
    config: { model: 'gemini-2.0-flash' },
  },
  {
    id: 'mock-azure',
    type: 'AZURE_OPENAI',
    name: 'Azure OpenAI',
    isDefault: false,
    createdAt: '2026-04-05T00:00:00Z',
    config: { deployment: 'gpt-4o' },
  },
  {
    id: 'mock-ollama',
    type: 'OLLAMA',
    name: 'Ollama (local)',
    isDefault: false,
    createdAt: '2026-05-20T00:00:00Z',
    config: { model: 'llama3', host: 'http://10.0.0.15' },
  },
]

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
      {health.latencyMs ? ` · ${health.latencyMs}ms` : ''}
    </Badge>
  )
}

function ProviderCard({
  provider,
  health,
  onSetDefault,
  onTest,
  testing,
  settingDefault,
}: {
  provider: AiProvider
  health?: ProviderHealth | null
  onSetDefault: () => void
  onTest: () => void
  testing: boolean
  settingDefault: boolean
}) {
  return (
    <Card className={cn(provider.isDefault && 'ring-2 ring-primary/20')}>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
            <Bot className="size-5 text-primary" />
          </div>
          <div>
            <CardTitle className="text-base">{provider.name}</CardTitle>
            <CardDescription>{provider.type.replaceAll('_', ' ')}</CardDescription>
          </div>
        </div>
        {provider.isDefault ? (
          <Badge variant="default">
            <Star className="size-3" />
            Default
          </Badge>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-4">
        <HealthBadge health={health} />
        <p className="text-xs text-muted-foreground">
          Model: {String(provider.config.model ?? provider.config.deployment ?? '—')}
        </p>
        <div className="flex flex-wrap gap-2">
          {!provider.isDefault ? (
            <Button size="sm" variant="outline" disabled={settingDefault} onClick={onSetDefault}>
              {settingDefault ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
              Set default
            </Button>
          ) : null}
          <Button size="sm" variant="outline" disabled={testing} onClick={onTest}>
            {testing ? <Loader2 className="size-4 animate-spin" /> : null}
            Test connection
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export default function AiSettingsPage() {
  const { data: apiProviders, isLoading, isError } = useAiProviders()
  const { data: defaultHealth } = useAiProviderHealth()
  const setDefault = useSetDefaultAiProvider()
  const testProvider = useTestAiProvider()

  const providers =
    apiProviders && apiProviders.length > 0
      ? apiProviders
      : isError || (!isLoading && (!apiProviders || apiProviders.length === 0))
        ? MOCK_PROVIDERS
        : []

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">AI Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Configure LLM providers for alert explanation and incident analysis
        </p>
      </div>

      {defaultHealth ? (
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="flex items-center justify-between py-4">
            <div>
              <p className="text-sm font-medium">Default provider health</p>
              <p className="text-xs text-muted-foreground">
                {defaultHealth.message ?? 'Periodic connectivity check'}
              </p>
            </div>
            <HealthBadge health={defaultHealth} />
          </CardContent>
        </Card>
      ) : null}

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading providers…</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {providers.map((provider) => (
            <ProviderCard
              key={provider.id}
              provider={provider}
              health={provider.isDefault ? defaultHealth : undefined}
              settingDefault={setDefault.isPending}
              testing={testProvider.isPending}
              onSetDefault={() => setDefault.mutate(provider.id)}
              onTest={() => testProvider.mutate({ id: provider.id })}
            />
          ))}
        </div>
      )}

      {providers.length === 0 && !isLoading ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            No AI providers configured. Complete setup or add a provider via the API.
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
