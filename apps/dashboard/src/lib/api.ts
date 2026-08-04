import { API_BASE_URL } from '@/lib/config'

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const ACCESS_TOKEN_KEY = 'aina.accessToken'
const REFRESH_TOKEN_KEY = 'aina.refreshToken'
const USER_KEY = 'aina.user'

export interface SessionUser {
  id: string
  username: string
  email: string
  orgId: string
  role: string | null
  permissions: string[]
}

export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_TOKEN_KEY)
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_TOKEN_KEY)
}

export function getSessionUser(): SessionUser | null {
  const raw = localStorage.getItem(USER_KEY)
  return raw ? (JSON.parse(raw) as SessionUser) : null
}

/** True when the signed-in user holds the given permission. */
export function hasPermission(permission: string): boolean {
  return getSessionUser()?.permissions.includes(permission) ?? false
}

export function storeSession(tokens: { accessToken: string; refreshToken: string }, user?: SessionUser): void {
  localStorage.setItem(ACCESS_TOKEN_KEY, tokens.accessToken)
  localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken)
  if (user) {
    localStorage.setItem(USER_KEY, JSON.stringify(user))
  }
}

export function clearSession(): void {
  localStorage.removeItem(ACCESS_TOKEN_KEY)
  localStorage.removeItem(REFRESH_TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers)
  headers.set('Content-Type', 'application/json')

  const token = getAccessToken()
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers })

  if (!response.ok) {
    let message = response.statusText
    try {
      const body = await response.json()
      message = Array.isArray(body.message) ? body.message.join(', ') : (body.message ?? message)
    } catch {
      // Non-JSON error body; keep the status text.
    }
    throw new ApiError(response.status, message)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return (await response.json()) as T
}
