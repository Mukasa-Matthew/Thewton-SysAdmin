import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Navigate, useNavigate } from 'react-router-dom'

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { api, ApiError } from '@/lib/api'
import { useSetupStatus } from '@/lib/setup-status'

const STEPS = [
  'Welcome',
  'Organization',
  'Administrator',
  'Database',
  'AI Provider',
  'Notifications',
  'Complete',
] as const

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
  aiProvider: { type: string; host: string; port: string; model: string; apiKey: string; baseUrl: string }
  notifications: { skip: boolean; type: string; smtpHost: string; smtpPort: string; smtpUser: string; smtpPassword: string }
}

const INITIAL_DATA: WizardData = {
  organization: { name: '', country: '', timezone: 'UTC' },
  admin: { username: '', email: '', password: '', confirmPassword: '' },
  aiProvider: { type: 'OLLAMA', host: '', port: '11434', model: '', apiKey: '', baseUrl: '' },
  notifications: { skip: true, type: 'SMTP', smtpHost: '', smtpPort: '587', smtpUser: '', smtpPassword: '' },
}

function buildAiProviderPayload(p: WizardData['aiProvider']) {
  if (p.type === 'OLLAMA') {
    return { type: p.type, config: { host: p.host, port: Number(p.port) || 11434, model: p.model } }
  }
  if (p.type === 'CUSTOM') {
    return { type: p.type, config: { baseUrl: p.baseUrl, apiKey: p.apiKey, model: p.model } }
  }
  return { type: p.type, config: { apiKey: p.apiKey, model: p.model } }
}

export default function SetupPage() {
  const navigate = useNavigate()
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
          aiProvider: buildAiProviderPayload(data.aiProvider),
          notificationChannels: data.notifications.skip
            ? undefined
            : [
                {
                  type: data.notifications.type,
                  config: {
                    host: data.notifications.smtpHost,
                    port: Number(data.notifications.smtpPort) || 587,
                    user: data.notifications.smtpUser,
                    password: data.notifications.smtpPassword,
                  },
                },
              ],
        }),
      }),
  })

  if (!isLoading && status?.wizardCompleted && !completeMutation.isSuccess) {
    return <Navigate to="/login" replace />
  }

  const update = <K extends keyof WizardData>(section: K, patch: Partial<WizardData[K]>) => {
    setData((prev) => ({ ...prev, [section]: { ...prev[section], ...patch } }))
    setValidationError(null)
  }

  const next = () => {
    if (step === 1 && !data.organization.name.trim()) {
      setValidationError('Organization name is required.')
      return
    }
    if (step === 2) {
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
      onSuccess: () => setStep(STEPS.length - 1),
    })
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <CardDescription>
            Step {Math.min(step + 1, STEPS.length)} of {STEPS.length} — {STEPS[step]}
          </CardDescription>
          <CardTitle className="text-2xl">Thewton First-Time Setup</CardTitle>
        </CardHeader>

        <CardContent className="space-y-4">
          {step === 0 && (
            <p className="text-sm text-muted-foreground">
              Welcome to Thewton SysAdmin, the AI-powered infrastructure intelligence platform.
              This one-time wizard provisions your organization, the first administrator account,
              and your AI provider. It takes less than five minutes.
            </p>
          )}

          {step === 1 && (
            <>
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

          {step === 2 && (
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

          {step === 3 && (
            <Alert variant={status?.databaseConnected ? 'default' : 'destructive'}>
              <AlertTitle>
                {status?.databaseConnected ? 'Database connected' : 'Database unreachable'}
              </AlertTitle>
              <AlertDescription>
                {status?.databaseConnected
                  ? 'PostgreSQL connectivity verified. You can continue.'
                  : 'The backend could not reach PostgreSQL. Check your DATABASE_URL and retry.'}
              </AlertDescription>
            </Alert>
          )}

          {step === 4 && (
            <>
              <div className="space-y-2">
                <Label>Provider</Label>
                <Select
                  value={data.aiProvider.type}
                  onValueChange={(value) => update('aiProvider', { type: value })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {AI_PROVIDER_TYPES.map((t) => (
                      <SelectItem key={t.value} value={t.value}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {data.aiProvider.type === 'OLLAMA' && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="ai-host">Host URL</Label>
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
                    />
                  </div>
                </>
              )}

              {data.aiProvider.type === 'CUSTOM' && (
                <div className="space-y-2">
                  <Label htmlFor="ai-base-url">Base URL</Label>
                  <Input
                    id="ai-base-url"
                    value={data.aiProvider.baseUrl}
                    onChange={(e) => update('aiProvider', { baseUrl: e.target.value })}
                    placeholder="https://ai.internal.example/v1"
                  />
                </div>
              )}

              {data.aiProvider.type !== 'OLLAMA' && (
                <div className="space-y-2">
                  <Label htmlFor="ai-key">API key</Label>
                  <Input
                    id="ai-key"
                    type="password"
                    value={data.aiProvider.apiKey}
                    onChange={(e) => update('aiProvider', { apiKey: e.target.value })}
                  />
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="ai-model">Model</Label>
                <Input
                  id="ai-model"
                  value={data.aiProvider.model}
                  onChange={(e) => update('aiProvider', { model: e.target.value })}
                  placeholder={data.aiProvider.type === 'OLLAMA' ? 'llama3' : 'model identifier'}
                />
              </div>
            </>
          )}

          {step === 5 && (
            <>
              <p className="text-sm text-muted-foreground">
                Optionally configure an SMTP notification channel now, or skip and add channels
                later in Settings.
              </p>
              {!data.notifications.skip && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="smtp-host">SMTP host</Label>
                    <Input
                      id="smtp-host"
                      value={data.notifications.smtpHost}
                      onChange={(e) => update('notifications', { smtpHost: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="smtp-port">SMTP port</Label>
                    <Input
                      id="smtp-port"
                      value={data.notifications.smtpPort}
                      onChange={(e) => update('notifications', { smtpPort: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="smtp-user">SMTP username</Label>
                    <Input
                      id="smtp-user"
                      value={data.notifications.smtpUser}
                      onChange={(e) => update('notifications', { smtpUser: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="smtp-password">SMTP password</Label>
                    <Input
                      id="smtp-password"
                      type="password"
                      value={data.notifications.smtpPassword}
                      onChange={(e) => update('notifications', { smtpPassword: e.target.value })}
                    />
                  </div>
                </>
              )}
              <Button
                variant="outline"
                onClick={() => update('notifications', { skip: !data.notifications.skip })}
              >
                {data.notifications.skip ? 'Configure SMTP now' : 'Skip notifications'}
              </Button>
            </>
          )}

          {step === 6 && (
            <Alert>
              <AlertTitle>Installation complete</AlertTitle>
              <AlertDescription>
                Your organization and administrator account are ready. Sign in to open the
                dashboard.
              </AlertDescription>
            </Alert>
          )}

          {validationError && (
            <Alert variant="destructive">
              <AlertDescription>{validationError}</AlertDescription>
            </Alert>
          )}

          {completeMutation.isError && step !== 6 && (
            <Alert variant="destructive">
              <AlertTitle>Setup failed</AlertTitle>
              <AlertDescription>
                {completeMutation.error instanceof ApiError
                  ? completeMutation.error.message
                  : 'Unexpected error. Check the backend logs.'}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>

        <CardFooter className="flex justify-between">
          {step > 0 && step < 6 ? (
            <Button variant="outline" onClick={() => setStep((s) => s - 1)}>
              Back
            </Button>
          ) : (
            <span />
          )}

          {step < 5 && (
            <Button onClick={next} disabled={step === 3 && !status?.databaseConnected}>
              {step === 0 ? 'Start setup' : 'Next'}
            </Button>
          )}
          {step === 5 && (
            <Button onClick={finish} disabled={completeMutation.isPending}>
              {completeMutation.isPending ? 'Provisioning…' : 'Finish setup'}
            </Button>
          )}
          {step === 6 && <Button onClick={() => navigate('/login')}>Go to Login</Button>}
        </CardFooter>
      </Card>
    </main>
  )
}
