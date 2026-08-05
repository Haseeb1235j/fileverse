import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { getCurrentUser } from '@/lib/auth'
import { trackEvent } from '@/lib/analytics'

export const runtime = 'nodejs'

// Become a seller (upgrade buyer account to seller).
// Accepts: storeName, storeSlug, storeDescription, contactEmail, country, bio.
// Validates required fields, prevents duplicate store_slug.
export async function POST(req: NextRequest) {
  try {
    const { profile } = await getCurrentUser()
    if (!profile) {
      throw new FriendlyError('UNAUTHORIZED', 'Please sign in to continue.', 401)
    }

    // If seller profile already exists, don't create a duplicate — just return it
    const existing = await db.sellerProfile.findUnique({ where: { userId: profile.id } })
    if (existing) {
      // Ensure profile role is updated
      if (profile.role !== 'seller' && profile.role !== 'admin') {
        await db.profile.update({ where: { id: profile.id }, data: { role: 'seller' } })
      }
      return jsonResponse({ seller: existing, message: 'Seller profile already exists.' })
    }

    // Ensure profiles row exists (repair if missing — shouldn't happen, but safe)
    const fullProfile = await db.profile.findUnique({ where: { id: profile.id } })
    if (!fullProfile) {
      throw new FriendlyError('PROFILE_MISSING', 'Profile missing. Repair profile first.', 404)
    }

    const body = await req.json().catch(() => ({}))

    // --- Validate required fields ---
    const storeName = String(body.storeName || '').trim()
    const storeDescription = String(body.storeDescription || '').trim()
    const contactEmail = String(body.contactEmail || '').trim().toLowerCase()
    const country = body.country ? String(body.country).trim() : null
    const bio = body.bio ? String(body.bio).trim() : null

    if (!storeName) throw new FriendlyError('MISSING_FIELDS', 'Store name is required.', 400)
    if (!storeDescription) throw new FriendlyError('MISSING_FIELDS', 'Store description is required.', 400)
    if (!contactEmail) throw new FriendlyError('MISSING_FIELDS', 'Contact email is required.', 400)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      throw new FriendlyError('INVALID_EMAIL', 'Please enter a valid contact email.', 400)
    }

    // --- Validate + sanitize store slug ---
    let storeSlug = String(body.storeSlug || storeName).toLowerCase().replace(/[^a-z0-9-]/g, '')
    if (!storeSlug) {
      throw new FriendlyError('MISSING_FIELDS', 'Store slug is required.', 400)
    }
    if (!/^[a-z0-9-]+$/.test(storeSlug)) {
      throw new FriendlyError('INVALID_SLUG', 'Store slug must be lowercase, URL-safe (letters, numbers, hyphens only).', 400)
    }

    // --- Prevent duplicate store_slug ---
    const slugTaken = await db.sellerProfile.findUnique({ where: { storeSlug } })
    if (slugTaken) {
      throw new FriendlyError('SLUG_TAKEN', 'Store slug already taken. Please choose a different store URL.', 409)
    }

    // --- Create seller profile ---
    const seller = await db.sellerProfile.create({
      data: {
        userId: profile.id,
        storeName,
        storeSlug,
        storeDescription,
        bio,
        country,
        contactEmail,
        sellerStatus: 'active',
        verificationStatus: 'pending',
        stripeAccountStatus: 'not_connected',
        bannerGradient: 'linear-gradient(135deg,#6d28d9 0%,#0891b2 100%)',
        socialLinks: '{}',
      },
    })

    // Update profiles.role to seller (unless already admin)
    if (fullProfile.role !== 'admin') {
      await db.profile.update({ where: { id: profile.id }, data: { role: 'seller' } })
    }

    // Create storefront + trust score
    await db.storefront.create({ data: { sellerId: seller.id } })
    await db.trustScore.create({ data: { sellerId: seller.id } })

    await trackEvent({ event: 'seller_onboarded', userId: profile.id, entityType: 'seller', entityId: seller.id })

    return jsonResponse({ seller, message: 'Seller profile created successfully.' })
  } catch (e) {
    return errorResponse(e)
  }
}
