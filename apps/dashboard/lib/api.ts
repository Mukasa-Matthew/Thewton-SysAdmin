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

export function getAccessToken(): string | null {
  return getStorageItem(ACCESS_TOKEN_KEY)
}

export function getRefreshToken(): string | null {
  return getStorageItem(REFRESH_TOKEN_KEY)
}

export function getSessionUser(): SessionUser | null {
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
