import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { getCurrentUser } from '@/lib/auth'
import { trackEvent, AnalyticsEvents } from '@/lib/analytics'
import { attachProductsToClaims } from '@/lib/claims'

export const runtime = 'nodejs'

export async function GET() {
  try {
    const { profile } = await getCurrentUser()
    if (!profile) return jsonResponse({ claims: [] })
    const claims = await attachProductsToClaims(
      await db.copyrightClaim.findMany({
        where: { claimantId: profile.id },
        orderBy: { createdAt: 'desc' },
      }),
    )
    return jsonResponse({ claims })
  } catch (e) {
    return errorResponse(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    const { profile } = await getCurrentUser()
    if (!profile) throw new FriendlyError('UNAUTHORIZED', 'Please sign in.', 401)
    const body = await req.json().catch(() => ({}))
    const productId = String(body.productId || '')
    const claimType = String(body.claimType || '').trim()
    const proofUrl = body.proofUrl ? String(body.proofUrl) : null
    const details = String(body.details || '').trim()
    if (!productId || !claimType) throw new FriendlyError('MISSING_FIELDS', 'productId and claimType required.', 400)

    const product = await db.product.findUnique({ where: { id: productId } })
    if (!product) throw new FriendlyError('NOT_FOUND', 'Product not found.', 404)

    const claim = await db.copyrightClaim.create({
      data: { claimantId: profile.id, productId, claimType, proofUrl, details, status: 'open' },
    })
    await trackEvent({ event: AnalyticsEvents.COPYRIGHT_CLAIM_SUBMITTED, userId: profile.id, entityType: 'product', entityId: productId })
    return jsonResponse({ claim })
  } catch (e) {
    return errorResponse(e)
  }
}
