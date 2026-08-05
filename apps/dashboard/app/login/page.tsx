'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'

import { ThewtonMark } from '@/components/brand/thewton-mark'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api, ApiError, storeSession, type SessionUser } from '@/lib/api'
import { BRAND } from '@/lib/brand'

interface LoginResponse {
  accessToken: string
  refreshToken: string
  user: SessionUser
}

export default function LoginPage() {
  const router = useRouter()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)

  const loginMutation = useMutation({
    mutationFn: () =>
      api<LoginResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password }),
      }),
    onSuccess: (data) => {
      storeSession(data, data.user)
      router.push('/')
    },
  })

  useEffect(() => {
    if (!remember) return
    const saved = localStorage.getItem('thewton.rememberIdentifier')
    if (saved) setIdentifier(saved)
  }, [remember])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (remember) {
      localStorage.setItem('thewton.rememberIdentifier', identifier)
    } else {
      localStorage.removeItem('thewton.rememberIdentifier')
    }
    loginMutation.mutate()
  }

  return (
    <main className="flex min-h-screen">
      <section
        className="relative hidden w-[45%] overflow-hidden lg:flex lg:flex-col lg:justify-between"
        style={{ backgroundColor: '#0B3D47' }}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage: `
              linear-gradient(rgba(255,255,255,0.06) 1px, transparent 1px),
              linear-gradient(90deg, rgba(255,255,255,0.06) 1px, transparent 1px)
            `,
            backgroundSize: '32px 32px',
          }}
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 20% 80%, rgba(15,93,107,0.5) 0%, transparent 50%), radial-gradient(ellipse at 80% 20%, rgba(69,107,132,0.3) 0%, transparent 40%)',
          }}
        />

        <div className="relative z-10 flex flex-1 flex-col justify-center px-12 xl:px-16">
          <div className="mb-6 text-white">
            <ThewtonMark size={56} className="text-teal-300" />
          </div>
          <p className="text-4xl font-bold tracking-tight text-white xl:text-5xl">
            {BRAND.short}
          </p>
          <p className="mt-2 text-xl font-semibold text-white/90">{BRAND.full}</p>
          <p className="mt-4 text-sm font-medium tracking-wide text-teal-200/80 uppercase">
            {BRAND.tagline}
          </p>
          <p className="mt-8 max-w-md text-base leading-relaxed text-white/70">
            Enterprise infrastructure intelligence that unifies server inventory, live monitoring,
            AI-assisted incident analysis, and approval-gated automation — so your team operates
            with confidence across every node in the estate.
          </p>
        </div>

        <div className="relative z-10 border-t border-white/10 px-12 py-6 xl:px-16">
          <p className="text-xs text-white/40">
            Secure agentless monitoring · Human-in-the-loop remediation
          </p>
        </div>
      </section>

      <section className="flex flex-1 items-center justify-center bg-surface px-6 py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">
              {BRAND.short}
            </p>
            <h1 className="mt-1 text-2xl font-semibold text-foreground">{BRAND.full}</h1>
          </div>

          <h2 className="text-2xl font-semibold tracking-tight text-foreground">Sign in</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Use your administrator or team credentials.
          </p>

          <form onSubmit={submit} className="mt-8 space-y-5">
            <div className="space-y-2">
              <Label htmlFor="identifier">Email or username</Label>
              <Input
                id="identifier"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                autoComplete="username"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>

            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="size-4 rounded border-border accent-primary"
              />
              Remember me
            </label>

            {loginMutation.isError ? (
              <Alert variant="destructive">
                <AlertDescription>
                  {loginMutation.error instanceof ApiError
                    ? loginMutation.error.message
                    : 'Login failed. Check the backend connection.'}
                </AlertDescription>
              </Alert>
            ) : null}

            <Button type="submit" className="w-full" disabled={loginMutation.isPending}>
              {loginMutation.isPending ? 'Signing in…' : 'Sign in'}
            </Button>

            <Button type="button" variant="outline" className="w-full" disabled>
              Sign in with SSO
              <span className="ml-1 text-xs text-muted-foreground">(Coming soon)</span>
            </Button>
          </form>
        </div>
      </section>
    </main>
  )
}
