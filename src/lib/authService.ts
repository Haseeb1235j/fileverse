// FileVerse — client-side auth service
// Single source of truth for all auth operations from the browser.
// Wraps fetch calls to /api/auth/* and returns typed results.

import type { Profile, SellerProfile } from './types'

export interface AuthResult {
  profile: Profile
  seller: SellerProfile | null
  message?: string
  recovered?: boolean
}

export class AuthError extends Error {
  code?: string
  status?: number
  constructor(message: string, code?: string, status?: number) {
    super(message)
    this.code = code
    this.status = status
  }
}

async function authFetch<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'include',
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const msg = (data && (data.error || data.message)) || `Request failed (${res.status})`
    throw new AuthError(msg, data?.code, res.status)
  }
  return data as T
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export async function signIn(email: string, password: string): Promise<AuthResult> {
  const e = String(email || '').trim().toLowerCase()
  const p = String(password || '')
  if (!e || !p) throw new AuthError('Email and password are required.', 'MISSING_FIELDS', 400)
  return authFetch<AuthResult>('/api/auth/signin', { email: e, password: p })
}

export async function signUp(input: {
  email: string
  password: string
  fullName?: string
  role?: 'buyer' | 'seller'
  storeName?: string
  storeSlug?: string
}): Promise<AuthResult> {
  const email = String(input.email || '').trim().toLowerCase()
  const password = String(input.password || '')
  if (!email || !password) throw new AuthError('Email and password are required.', 'MISSING_FIELDS', 400)
  if (password.length < 6) throw new AuthError('Password must be at least 6 characters.', 'WEAK_PASSWORD', 400)
  return authFetch<AuthResult>('/api/auth/signup', {
    email,
    password,
    fullName: input.fullName?.trim() || undefined,
    role: input.role === 'seller' ? 'seller' : 'buyer',
    storeName: input.storeName?.trim() || undefined,
    storeSlug: input.storeSlug?.trim() || undefined,
  })
}

export async function signOut(): Promise<void> {
  await authFetch<{ message: string }>('/api/auth/signout')
}

export async function getCurrentUser(): Promise<{ profile: Profile | null; seller: SellerProfile | null }> {
  const res = await fetch('/api/auth/me', { credentials: 'include' })
  if (!res.ok) return { profile: null, seller: null }
  return res.json()
}

export async function resetPassword(email: string, newPassword: string): Promise<AuthResult> {
  const e = String(email || '').trim().toLowerCase()
  const p = String(newPassword || '')
  if (!e || !p) throw new AuthError('Email and new password are required.', 'MISSING_FIELDS', 400)
  if (p.length < 6) throw new AuthError('Password must be at least 6 characters.', 'WEAK_PASSWORD', 400)
  return authFetch<AuthResult>('/api/auth/reset-password', { email: e, newPassword: p })
}

// One-click demo login — uses the known demo credentials.
// NOTE: the demo seller is the real "Haseeb Digital Labs" account (double "aa" in the email).
export async function loginDemo(role: 'buyer' | 'seller' | 'admin'): Promise<AuthResult> {
  const creds = {
    buyer: { email: 'buyer@fileverse.demo', password: 'buyer123' },
    seller: { email: 'haaseebrahman21@gmail.com', password: 'seller123' },
    admin: { email: 'admin@fileverse.demo', password: 'admin123' },
  }[role]
  return authFetch<AuthResult>('/api/auth/signin', creds)
}

// Role-based destination route
export function getRedirectForRole(role: string): string {
  if (role === 'admin') return '/admin'
  if (role === 'seller') return '/seller'
  return '/buyer'
}
