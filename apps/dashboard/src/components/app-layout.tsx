import { NavLink, Outlet, useNavigate } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { api, clearSession, getRefreshToken, getSessionUser } from '@/lib/api'
import { BRAND } from '@/lib/brand'
import { cn } from '@/lib/utils'

const NAV_ITEMS = [
  { to: '/', label: 'Overview', end: true },
  { to: '/servers', label: 'Servers', end: false },
  { to: '/topology', label: 'Topology', end: false },
  { to: '/alerts', label: 'Alerts', end: false },
  { to: '/memory', label: 'Memory', end: false },
  { to: '/automation', label: 'Automation', end: false },
  { to: '/ssh-keys', label: 'SSH Keys', end: false },
  { to: '/ai-settings', label: 'AI Settings', end: false },
]

export default function AppLayout() {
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
    <div className="min-h-screen bg-background">
      <header className="flex items-center justify-between border-b px-6 py-3">
        <div className="flex items-center gap-8">
          <h1 className="text-lg font-semibold tracking-tight text-indigo-600" title={BRAND.full}>
            {BRAND.short}
          </h1>
          <nav className="flex items-center gap-1">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-secondary text-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-muted-foreground">
            {user ? `${user.username} — ${user.role ?? 'No role'}` : ''}
          </span>
          <Button variant="outline" size="sm" onClick={logout}>
            Sign out
          </Button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl p-6">
        <Outlet />
      </main>
    </div>
  )
}
