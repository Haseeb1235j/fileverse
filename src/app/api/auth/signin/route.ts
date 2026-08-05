import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { verifyPassword, setSessionCookie } from '@/lib/auth'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'

export const runtime = 'nodejs'

// ── Sign-in rate limiter ──
// In-memory sliding window per client IP. On serverless each instance keeps
// its own window, which still meaningfully slows brute-force attempts.
const WINDOW_MS = 10 * 60 * 1000
const MAX_FAILURES = 10
const failures = new Map<string, { count: number; first: number }>()

function isRateLimited(key: string): boolean {
  const entry = failures.get(key)
  if (!entry) return false
  if (Date.now() - entry.first > WINDOW_MS) {
    failures.delete(key)
    return false
  }
  return entry.count >= MAX_FAILURES
}

function recordFailure(key: string) {
  if (failures.size > 5000) failures.clear() // bound memory
  const entry = failures.get(key)
  if (!entry || Date.now() - entry.first > WINDOW_MS) {
    failures.set(key, { count: 1, first: Date.now() })
  } else {
    entry.count++
  }
}

export async function POST(req: NextRequest) {
  try {
    const forwarded = req.headers.get('x-forwarded-for')
    const clientIp = forwarded ? forwarded.split(',')[0].trim() : 'local'
    if (isRateLimited(clientIp)) {
      throw new FriendlyError(
        'TOO_MANY_ATTEMPTS',
        'Too many failed sign-in attempts. Please wait a few minutes and try again.',
        429,
      )
    }

    const body = await req.json().catch(() => ({}))
    // CRITICAL: trim + lowercase email before DB lookup. This is the #1 cause of
    // "Invalid email or password" errors when users accidentally type trailing
    // whitespace or mixed-case emails.
    const email = String(body.email || '').trim().toLowerCase()
    const password = String(body.password || '')

    if (!email || !password) {
      throw new FriendlyError('MISSING_FIELDS', 'Email and password are required.', 400)
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new FriendlyError('INVALID_EMAIL', 'Please enter a valid email address.', 400)
    }

    const profile = await db.profile.findUnique({ where: { email } })
    if (!profile || !verifyPassword(password, profile.password)) {
      recordFailure(clientIp)
      // Same message whether email is wrong or password is wrong (don't leak which)
      throw new FriendlyError('INVALID_CREDENTIALS', 'Invalid email or password.', 401)
    }

    // Successful login clears this IP's failure window
    failures.delete(clientIp)

    const seller = await db.sellerProfile.findUnique({ where: { userId: profile.id } })
    await setSessionCookie(profile.id, profile.email, profile.role)

    const { password: _pw, ...safe } = profile
    return jsonResponse({ profile: safe, seller, message: 'Signed in.' })
  } catch (e) {
    return errorResponse(e)
  }
}
