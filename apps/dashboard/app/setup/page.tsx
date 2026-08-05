'use client'

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { api, ApiError } from '@/lib/api'
import { useSetupStatus } from '@/lib/setup-status'
import { cn } from '@/lib/utils'

const STEPS = ['Organization', 'Administrator', 'AI Provider', 'Complete'] as const

const AI_PROVIDER_TYPES = [
  { value: 'OLLAMA', label: 'Local LLM (Ollama)' },
  { value: 'OPENAI', label: 'OpenAI' },
  { value: 'ANTHROPIC', label: 'Anthropic Claude' },
  { value: 'GEMINI', label: 'Google Gemini' },
  { value: 'AZURE_OPENAI', label: 'Azure OpenAI' },
  { value: 'CUSTOM', label: 'Custom Enterprise Endpoint' },
] as const

interface WizardData {
  organization: { name: string; country: string; timezone: string }
  admin: { username: string; email: string; password: string; confirmPassword: string }
  aiProvider: {
    type: string
    host: string
    port: string
    model: string
    apiKey: string
    baseUrl: string
    endpoint: string
    deployment: string
    skip: boolean
  }
}

const INITIAL_DATA: WizardData = {
  organization: { name: '', country: '', timezone: 'UTC' },
  admin: { username: '', email: '', password: '', confirmPassword: '' },
  aiProvider: {
    type: 'OLLAMA',
    host: '',
    port: '11434',
    model: '',
    apiKey: '',
    baseUrl: '',
    endpoint: '',
    deployment: '',
    skip: false,
  },
}

function buildAiProviderPayload(p: WizardData['aiProvider']) {
  if (p.skip) return undefined
  if (p.type === 'OLLAMA') {
    return { type: p.type, config: { host: p.host, port: Number(p.port) || 11434, model: p.model } }
  }
  if (p.type === 'CUSTOM') {
    return { type: p.type, config: { baseUrl: p.baseUrl, apiKey: p.apiKey || undefined, model: p.model } }
  }
  if (p.type === 'AZURE_OPENAI') {
    return {
      type: p.type,
      config: {
        apiKey: p.apiKey,
        endpoint: p.endpoint,
        deployment: p.deployment,
        model: p.model || p.deployment,
      },
    }
  }
  return { type: p.type, config: { apiKey: p.apiKey, model: p.model } }
}

export default function SetupPage() {
  const router = useRouter()
  const { data: status, isLoading } = useSetupStatus()
  const [step, setStep] = useState(0)
  const [data, setData] = useState<WizardData>(INITIAL_DATA)
  const [validationError, setValidationError] = useState<string | null>(null)

  const completeMutation = useMutation({
    mutationFn: () =>
      api<{ organizationId: string }>('/setup/complete', {
        method: 'POST',
        body: JSON.stringify({
          organization: {
            name: data.organization.name,
            country: data.organization.country || undefined,
            timezone: data.organization.timezone || undefined,
          },
          admin: {
            username: data.admin.username,
            email: data.admin.email,
            password: data.admin.password,
          },
          ...(buildAiProviderPayload(data.aiProvider)
            ? { aiProvider: buildAiProviderPayload(data.aiProvider) }
            : {}),
        }),
      }),
  })

  if (!isLoading && status?.wizardCompleted && !completeMutation.isSuccess) {
    router.replace('/login')
    return null
  }

  const update = <K extends keyof WizardData>(section: K, patch: Partial<WizardData[K]>) => {
    setData((prev) => ({ ...prev, [section]: { ...prev[section], ...patch } }))
    setValidationError(null)
  }

  const next = () => {
    if (step === 0 && !data.organization.name.trim()) {
      setValidationError('Organization name is required.')
      return
    }
    if (step === 1) {
      if (data.admin.username.trim().length < 3) {
        setValidationError('Username must be at least 3 characters.')
        return
      }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.admin.email)) {
        setValidationError('Enter a valid email address.')
        return
      }
      if (data.admin.password.length < 10) {
        setValidationError('Password must be at least 10 characters.')
        return
      }
      if (data.admin.password !== data.admin.confirmPassword) {
        setValidationError('Passwords do not match.')
        return
      }
    }
    setStep((s) => s + 1)
  }

  const finish = () => {
    completeMutation.mutate(undefined, {
      onSuccess: () => setStep(3),
    })
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-xl">
        <CardHeader>
          <CardDescription>
            Step {Math.min(step + 1, STEPS.length)} of {STEPS.length}
          </CardDescription>
          <CardTitle className="text-2xl">Thewton First-Time Setup</CardTitle>

          <div className="mt-4 flex gap-2">
            {STEPS.map((label, index) => (
              <div key={label} className="flex flex-1 flex-col gap-1.5">
                <div
                  className={cn(
                    'h-1.5 rounded-full transition-colors',
                    index <= step ? 'bg-primary' : 'bg-border',
                  )}
                />
                <span
                  className={cn(
                    'text-[10px] font-medium tracking-wide uppercase',
                    index <= step ? 'text-primary' : 'text-muted-foreground',
                  )}
                >
                  {label}
                </span>
              </div>
            ))}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {step === 0 && (
            <>
              <p className="text-sm text-muted-foreground">
                Welcome to Thewton SysAdmin. This one-time wizard provisions your organization,
                the first administrator account, and your AI provider.
              </p>
              <div className="space-y-2">
                <Label htmlFor="org-name">Organization name</Label>
                <Input
                  id="org-name"
                  value={data.organization.name}
                  onChange={(e) => update('organization', { name: e.target.value })}
                  placeholder="Thewton Technologies"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="org-country">Country</Label>
                <Input
                  id="org-country"
                  value={data.organization.country}
                  onChange={(e) => update('organization', { country: e.target.value })}
                  placeholder="Uganda"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="org-tz">Timezone</Label>
                <Input
                  id="org-tz"
                  value={data.organization.timezone}
                  onChange={(e) => update('organization', { timezone: e.target.value })}
                  placeholder="Africa/Kampala"
                />
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <div className="space-y-2">
                <Label htmlFor="admin-username">Username</Label>
                <Input
                  id="admin-username"
                  value={data.admin.username}
                  onChange={(e) => update('admin', { username: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="admin-email">Email</Label>
                <Input
                  id="admin-email"
                  type="email"
                  value={data.admin.email}
                  onChange={(e) => update('admin', { email: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="admin-password">Password</Label>
                <Input
                  id="admin-password"
                  type="password"
                  value={data.admin.password}
                  onChange={(e) => update('admin', { password: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="admin-confirm">Confirm password</Label>
                <Input
                  id="admin-confirm"
                  type="password"
                  value={data.admin.confirmPassword}
                  onChange={(e) => update('admin', { confirmPassword: e.target.value })}
                />
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <p className="text-sm text-muted-foreground">
                Choose your AI provider now, or skip and configure later under{' '}
                <strong>AI Settings</strong> (API keys, Ollama host/port, Azure endpoint).
              </p>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={data.aiProvider.skip}
                  onChange={(e) => update('aiProvider', { skip: e.target.checked })}
                  className="size-4 rounded border-border"
                />
                Skip AI setup for now
              </label>

              {!data.aiProvider.skip ? (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="ai-provider">Provider</Label>
                    <Select
                      id="ai-provider"
                      value={data.aiProvider.type}
                      onChange={(e) => update('aiProvider', { type: e.target.value })}
                    >
                      {AI_PROVIDER_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </Select>
                  </div>

                  {data.aiProvider.type === 'OLLAMA' ? (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="ai-host">Host / IP address</Label>
                        <Input
                          id="ai-host"
                          value={data.aiProvider.host}
                          onChange={(e) => update('aiProvider', { host: e.target.value })}
                          placeholder="http://10.0.0.15"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="ai-port">Port</Label>
                        <Input
                          id="ai-port"
                          value={data.aiProvider.port}
                          onChange={(e) => update('aiProvider', { port: e.target.value })}
                          placeholder="11434"
                        />
                      </div>
                    </>
                  ) : null}

                  {data.aiProvider.type === 'CUSTOM' ? (
                    <div className="space-y-2">
                      <Label htmlFor="ai-base-url">Base URL</Label>
                      <Input
                        id="ai-base-url"
                        value={data.aiProvider.baseUrl}
                        onChange={(e) => update('aiProvider', { baseUrl: e.target.value })}
                        placeholder="https://ai.internal.example/v1"
                      />
                    </div>
                  ) : null}

                  {data.aiProvider.type === 'AZURE_OPENAI' ? (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="ai-endpoint">Azure endpoint</Label>
                        <Input
                          id="ai-endpoint"
                          value={data.aiProvider.endpoint}
                          onChange={(e) => update('aiProvider', { endpoint: e.target.value })}
                          placeholder="https://example.openai.azure.com"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="ai-deployment">Deployment</Label>
                        <Input
                          id="ai-deployment"
                          value={data.aiProvider.deployment}
                          onChange={(e) => update('aiProvider', { deployment: e.target.value })}
                        />
                      </div>
                    </>
                  ) : null}

                  {data.aiProvider.type !== 'OLLAMA' ? (
                    <div className="space-y-2">
                      <Label htmlFor="ai-key">API key</Label>
                      <Input
                        id="ai-key"
                        type="password"
                        value={data.aiProvider.apiKey}
                        onChange={(e) => update('aiProvider', { apiKey: e.target.value })}
                        placeholder="sk-…"
                      />
                    </div>
                  ) : null}

                  <div className="space-y-2">
                    <Label htmlFor="ai-model">Model</Label>
                    <Input
                      id="ai-model"
                      value={data.aiProvider.model}
                      onChange={(e) => update('aiProvider', { model: e.target.value })}
                      placeholder={
                        data.aiProvider.type === 'OLLAMA' ? 'llama3' : 'model identifier'
                      }
                    />
                  </div>
                </>
              ) : null}
            </>
          )}

          {step === 3 && (
            <Alert>
              <AlertTitle>Installation complete</AlertTitle>
              <AlertDescription>
                Your organization and administrator account are ready. Sign in to open the
                dashboard.
              </AlertDescription>
            </Alert>
          )}

          {validationError ? (
            <Alert variant="destructive">
              <AlertDescription>{validationError}</AlertDescription>
            </Alert>
          ) : null}

          {completeMutation.isError && step !== 3 ? (
            <Alert variant="destructive">
              <AlertTitle>Setup failed</AlertTitle>
              <AlertDescription>
                {completeMutation.error instanceof ApiError
                  ? completeMutation.error.message
                  : 'Unexpected error. Check the backend logs.'}
              </AlertDescription>
            </Alert>
          ) : null}
        </CardContent>

        <CardFooter className="flex justify-between">
          {step > 0 && step < 3 ? (
            <Button variant="outline" onClick={() => setStep((s) => s - 1)}>
              Back
            </Button>
          ) : (
            <span />
          )}

          {step < 2 ? (
            <Button onClick={next}>{step === 0 ? 'Continue' : 'Next'}</Button>
          ) : null}
          {step === 2 ? (
            <Button onClick={finish} disabled={completeMutation.isPending}>
              {completeMutation.isPending ? 'Provisioning…' : 'Finish setup'}
            </Button>
          ) : null}
          {step === 3 ? (
            <Button onClick={() => router.push('/login')}>Go to Login</Button>
          ) : null}
        </CardFooter>
      </Card>
    </main>
  )
}
