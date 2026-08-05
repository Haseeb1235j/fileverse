import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { hashPassword, verifyPassword, setSessionCookie } from '@/lib/auth'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { trackEvent } from '@/lib/analytics'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    // Normalize email: trim + lowercase. This is the #1 cause of "invalid credentials".
    const email = String(body.email || '').trim().toLowerCase()
    const password = String(body.password || '')
    const fullName = String(body.fullName || '').trim()
    const role: 'buyer' | 'seller' = body.role === 'seller' ? 'seller' : 'buyer'

    if (!email || !password) {
      throw new FriendlyError('MISSING_FIELDS', 'Email and password are required.', 400)
    }
    if (password.length < 6) {
      throw new FriendlyError('WEAK_PASSWORD', 'Password must be at least 6 characters.', 400)
    }
    // Basic email format check
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new FriendlyError('INVALID_EMAIL', 'Please enter a valid email address.', 400)
    }

    const existing = await db.profile.findUnique({ where: { email } })
    if (existing) {
      // Smart recovery: if password matches, sign them in (covers "I forgot I already registered")
      if (verifyPassword(password, existing.password)) {
        const seller = await db.sellerProfile.findUnique({ where: { userId: existing.id } })
        await setSessionCookie(existing.id, existing.email, existing.role)
        const { password: _pw, ...safe } = existing
        return jsonResponse({
          profile: safe,
          seller,
          recovered: true,
          message: 'Welcome back! You already had an account — signed you in.',
        })
      }
      // Password doesn't match — clean message, no hint about which password
      throw new FriendlyError(
        'EMAIL_TAKEN',
        'An account with this email already exists. Try signing in or reset your password.',
        409,
      )
    }

    // Create username
    const usernameBase = (fullName || email.split('@')[0]).toLowerCase().replace(/[^a-z0-9]+/g, '-')
    let username = usernameBase || `user-${Date.now().toString(36)}`
    if (await db.profile.findUnique({ where: { username } })) {
      username = `${username}-${Math.random().toString(36).slice(2, 6)}`
    }

    const profile = await db.profile.create({
      data: {
        email,
        password: hashPassword(password),
        fullName: fullName || null,
        username,
        role,
      },
    })

    let seller: Awaited<ReturnType<typeof db.sellerProfile.create>> | null = null
    if (role === 'seller') {
      const requestedSlug = body.storeSlug ? String(body.storeSlug).toLowerCase().trim().replace(/[^a-z0-9-]/g, '') : ''
      const slugBase = requestedSlug || (fullName || email.split('@')[0]).toLowerCase().replace(/[^a-z0-9]+/g, '-')
      let storeSlug = slugBase || `store-${Math.random().toString(36).slice(2, 6)}`
      while (await db.sellerProfile.findUnique({ where: { storeSlug } })) {
        storeSlug = `${slugBase}-${Math.random().toString(36).slice(2, 6)}`
      }
      seller = await db.sellerProfile.create({
        data: {
          userId: profile.id,
          storeName: body.storeName?.trim() || (fullName ? `${fullName}'s Store` : 'My Store'),
          storeSlug,
          storeDescription: 'Welcome to my store on FileVerse.',
          contactEmail: email,
        },
      })
      await db.storefront.create({ data: { sellerId: seller.id } })
      await db.trustScore.create({ data: { sellerId: seller.id } })
    }

    await setSessionCookie(profile.id, profile.email, profile.role)
    await trackEvent({ event: 'signup', userId: profile.id })

    const { password: _pw, ...safe } = profile
    return jsonResponse({ profile: safe, seller, message: 'Account created successfully.' })
  } catch (e) {
    return errorResponse(e)
  }
}
