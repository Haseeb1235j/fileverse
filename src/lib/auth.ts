// FileVerse — auth utilities
// Demo-mode friendly: bcrypt-style hashing with Node crypto (scrypt), cookie session.

import crypto from 'crypto'
import { cookies } from 'next/headers'
import { db } from './db'
import { FriendlyError } from './errors'
import type { Profile, SellerProfile } from '@prisma/client'

export { hashPassword, verifyPassword } from './password'

const SESSION_COOKIE = 'fv_session'

// Anyone who knows the secret can sign in as anyone, so production must never
// fall back to a value published in this repository.
function sessionSecret(): string {
  const secret = process.env.SESSION_SECRET
  if (secret) return secret
  if (process.env.NODE_ENV === 'production') {
    console.error('[auth] SESSION_SECRET is not set. Sign-in is disabled until it is.')
    throw new FriendlyError('AUTH_NOT_CONFIGURED', 'Sign-in is not set up on this site yet.', 503)
  }
  return 'fileverse-dev-secret-change-me'
}

// ---------------------------------------------------------------------------
// Session tokens (stateless JWT-like)
// ---------------------------------------------------------------------------

interface SessionPayload {
  uid: string
  email: string
  role: string
  exp: number
}

export function signSession(payload: Omit<SessionPayload, 'exp'>): string {
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 7 // 7 days
  const body: SessionPayload = { ...payload, exp }
  const json = Buffer.from(JSON.stringify(body)).toString('base64url')
  const sig = crypto.createHmac('sha256', sessionSecret()).update(json).digest('hex')
  return `${json}.${sig}`
}

export function verifySession(token: string | undefined | null): SessionPayload | null {
  if (!token) return null
  const [json, sig] = token.split('.')
  if (!json || !sig) return null
  const expectedSig = crypto.createHmac('sha256', sessionSecret()).update(json).digest('hex')
  if (sig.length !== expectedSig.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null
  try {
    const payload = JSON.parse(Buffer.from(json, 'base64url').toString()) as SessionPayload
    if (payload.exp < Date.now()) return null
    return payload
  } catch {
    return null
  }
}

// ---------------------------------------------------------------------------
// Cookie helpers (server-side)
// ---------------------------------------------------------------------------

export async function setSessionCookie(uid: string, email: string, role: string) {
  const token = signSession({ uid, email, role })
  const store = await cookies()
  const isProduction = process.env.NODE_ENV === 'production'
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'strict' : 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7, // 7 days
  })
}

export async function clearSessionCookie() {
  const store = await cookies()
  store.delete(SESSION_COOKIE)
}

export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies()
  const token = store.get(SESSION_COOKIE)?.value
  return verifySession(token)
}

// ---------------------------------------------------------------------------
// Current user loader
// ---------------------------------------------------------------------------

export async function getCurrentUser(): Promise<{
  profile: Profile | null
  seller: SellerProfile | null
}> {
  const session = await getSession()
  if (!session) return { profile: null, seller: null }
  // Both lookups key off session.uid — run in parallel (one DB round trip instead of two)
  const [profile, seller] = await Promise.all([
    db.profile.findUnique({ where: { id: session.uid } }),
    db.sellerProfile.findUnique({ where: { userId: session.uid } }),
  ])
  if (!profile) return { profile: null, seller: null }
  return { profile, seller }
}

export async function requireAuth(): Promise<Profile> {
  const { profile } = await getCurrentUser()
  if (!profile) throw new Error('UNAUTHORIZED')
  return profile
}

export async function requireAdmin(): Promise<Profile> {
  const profile = await requireAuth()
  if (profile.role !== 'admin') throw new Error('FORBIDDEN')
  return profile
}

export async function requireSeller(): Promise<{ profile: Profile; seller: SellerProfile }> {
  const { profile, seller } = await getCurrentUser()
  if (!profile) throw new Error('UNAUTHORIZED')
  if (!seller) throw new Error('SELLER_REQUIRED')
  return { profile, seller }
}
