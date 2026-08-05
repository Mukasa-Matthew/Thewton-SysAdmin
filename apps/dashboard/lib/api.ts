import { API_BASE_URL } from '@/lib/config'

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const ACCESS_TOKEN_KEY = 'thewton.accessToken'
const REFRESH_TOKEN_KEY = 'thewton.refreshToken'
const USER_KEY = 'thewton.user'

/** Previous Vite SPA keys — migrate once so existing sessions keep working. */
const LEGACY_ACCESS_TOKEN_KEY = 'aina.accessToken'
const LEGACY_REFRESH_TOKEN_KEY = 'aina.refreshToken'
const LEGACY_USER_KEY = 'aina.user'

export interface SessionUser {
  id: string
  username: string
  email: string
  orgId: string
  role: string | null
  permissions: string[]
}

function getStorageItem(key: string): string | null {
  if (typeof window === 'undefined') return null
  return localStorage.getItem(key)
}

function setStorageItem(key: string, value: string): void {
  if (typeof window === 'undefined') return
  localStorage.setItem(key, value)
}

function removeStorageItem(key: string): void {
  if (typeof window === 'undefined') return
  localStorage.removeItem(key)
}

function migrateLegacySession(): void {
  if (typeof window === 'undefined') return
  if (localStorage.getItem(ACCESS_TOKEN_KEY)) return

  const legacyAccess = localStorage.getItem(LEGACY_ACCESS_TOKEN_KEY)
  const legacyRefresh = localStorage.getItem(LEGACY_REFRESH_TOKEN_KEY)
  if (!legacyAccess || !legacyRefresh) return

  localStorage.setItem(ACCESS_TOKEN_KEY, legacyAccess)
  localStorage.setItem(REFRESH_TOKEN_KEY, legacyRefresh)
  const legacyUser = localStorage.getItem(LEGACY_USER_KEY)
  if (legacyUser) localStorage.setItem(USER_KEY, legacyUser)

  localStorage.removeItem(LEGACY_ACCESS_TOKEN_KEY)
  localStorage.removeItem(LEGACY_REFRESH_TOKEN_KEY)
  localStorage.removeItem(LEGACY_USER_KEY)
}

export function getAccessToken(): string | null {
  migrateLegacySession()
  return getStorageItem(ACCESS_TOKEN_KEY)
}

export function getRefreshToken(): string | null {
  migrateLegacySession()
  return getStorageItem(REFRESH_TOKEN_KEY)
}

export function getSessionUser(): SessionUser | null {
  migrateLegacySession()
  const raw = getStorageItem(USER_KEY)
  return raw ? (JSON.parse(raw) as SessionUser) : null
}

/** True when the signed-in user holds the given permission. */
export function hasPermission(permission: string): boolean {
  return getSessionUser()?.permissions.includes(permission) ?? false
}

export function storeSession(
  tokens: { accessToken: string; refreshToken: string },
  user?: SessionUser,
): void {
  setStorageItem(ACCESS_TOKEN_KEY, tokens.accessToken)
  setStorageItem(REFRESH_TOKEN_KEY, tokens.refreshToken)
  if (user) {
    setStorageItem(USER_KEY, JSON.stringify(user))
  }
}

export function clearSession(): void {
  removeStorageItem(ACCESS_TOKEN_KEY)
  removeStorageItem(REFRESH_TOKEN_KEY)
  removeStorageItem(USER_KEY)
  removeStorageItem(LEGACY_ACCESS_TOKEN_KEY)
  removeStorageItem(LEGACY_REFRESH_TOKEN_KEY)
  removeStorageItem(LEGACY_USER_KEY)
}

function redirectToLogin(): void {
  if (typeof window === 'undefined') return
  const path = window.location.pathname
  if (path.startsWith('/login') || path.startsWith('/setup')) return
  clearSession()
  window.location.assign('/login/')
}

let refreshInFlight: Promise<boolean> | null = null

async function refreshAccessToken(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight

  refreshInFlight = (async () => {
    const refreshToken = getRefreshToken()
    if (!refreshToken) return false

    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      })
      if (!response.ok) return false

      const body = (await response.json()) as {
        accessToken: string
        refreshToken: string
      }
      storeSession({ accessToken: body.accessToken, refreshToken: body.refreshToken })

      // Refresh cached user permissions from /auth/me when possible.
      try {
        const meRes = await fetch(`${API_BASE_URL}/auth/me`, {
          headers: {
            Authorization: `Bearer ${body.accessToken}`,
            'Content-Type': 'application/json',
          },
        })
        if (meRes.ok) {
          const me = (await meRes.json()) as {
            userId: string
            username: string
            orgId: string
            role: string | null
            permissions: string[]
          }
          const previous = getSessionUser()
          storeSession(
            { accessToken: body.accessToken, refreshToken: body.refreshToken },
            {
              id: me.userId,
              username: me.username,
              email: previous?.email ?? '',
              orgId: me.orgId,
              role: me.role,
              permissions: me.permissions,
            },
          )
        }
      } catch {
        // Token refresh succeeded; permission refresh is best-effort.
      }

      return true
    } catch {
      return false
    } finally {
      refreshInFlight = null
    }
  })()

  return refreshInFlight
}

async function parseError(response: Response): Promise<ApiError> {
  let message = response.statusText
  try {
    const body = await response.json()
    message = Array.isArray(body.message) ? body.message.join(', ') : (body.message ?? message)
  } catch {
    // Non-JSON error body; keep the status text.
  }
  return new ApiError(response.status, message)
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const run = async (retried: boolean): Promise<T> => {
    const headers = new Headers(options.headers)
    if (!headers.has('Content-Type') && options.body) {
      headers.set('Content-Type', 'application/json')
    }

    const token = getAccessToken()
    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }

    const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers })

    if (response.status === 401 && !retried && !path.startsWith('/auth/')) {
      const refreshed = await refreshAccessToken()
      if (refreshed) {
        return run(true)
      }
      redirectToLogin()
      throw new ApiError(401, 'Session expired. Please sign in again.')
    }

    if (!response.ok) {
      throw await parseError(response)
    }

    if (response.status === 204) {
      return undefined as T
    }

    return (await response.json()) as T
  }

  return run(false)
}
