import { useNavigate } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { api, clearSession, getRefreshToken, getSessionUser } from '@/lib/api'

export default function DashboardPage() {
  const navigate = useNavigate()
  const user = getSessionUser()

  const logout = async () => {
    const refreshToken = getRefreshToken()
    if (refreshToken) {
      try {
        await api('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken }) })
      } catch {
        // Token may already be expired; clear the local session regardless.
      }
    }
    clearSession()
    navigate('/login', { replace: true })
  }

  return (
    <main className="min-h-screen bg-background">
      <header className="flex items-center justify-between border-b px-6 py-4">
        <h1 className="text-lg font-semibold tracking-tight text-indigo-600">AINA</h1>
        <div className="flex items-center gap-4">
          <span className="text-sm text-muted-foreground">
            {user ? `${user.username} — ${user.role ?? 'No role'}` : ''}
          </span>
          <Button variant="outline" size="sm" onClick={logout}>
            Sign out
          </Button>
        </div>
      </header>
      <section className="p-6">
        <h2 className="text-2xl font-semibold tracking-tight">Welcome to AINA</h2>
        <p className="mt-2 max-w-xl text-sm text-muted-foreground">
          Your instance is configured. Infrastructure inventory, monitoring, and AI diagnostics
          arrive in the next phases.
        </p>
      </section>
    </main>
  )
}
