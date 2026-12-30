import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { getCurrentUser } from '@/lib/auth'
import { trackEvent, AnalyticsEvents } from '@/lib/analytics'
import { getPaymentMode } from '@/lib/payments'

export const runtime = 'nodejs'

interface Params { params: Promise<{ id: string }> }

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const { id } = await params
    const product = await db.product.findFirst({
      where: { OR: [{ id }, { slug: id }] },
      include: {
        seller: true,
        files: true,
        reviews: { orderBy: { createdAt: 'desc' }, take: 50 },
      },
    })
    if (!product) throw new FriendlyError('NOT_FOUND', 'Product not found.', 404)
    if (product.status !== 'approved') {
      const { profile } = await getCurrentUser()
      const isOwner = profile?.id === product.seller.userId
      const isAdmin = profile?.role === 'admin'
      if (!isOwner && !isAdmin) {
        throw new FriendlyError('NOT_FOUND', 'Product not found.', 404)
      }
    }
    // related
    const related = await db.product.findMany({
      where: { status: 'approved', category: product.category, id: { not: product.id } },
      take: 6,
    })

    // Seller Stripe readiness (safe to expose — no account IDs or secrets)
    // Only Stripe mode needs it: demo and Razorpay purchases do not use the seller's account
    const sellerStripeReady = getPaymentMode() !== 'stripe' || !!(product.seller?.stripeChargesEnabled && product.seller?.stripeAccountId)
    const sellerStripeStatus = product.seller?.stripeAccountStatus || 'not_connected'

    // increment view
    await trackEvent({ event: AnalyticsEvents.PRODUCT_VIEW, entityType: 'product', entityId: product.id })

    // Public response: leave out the seller's payment account and private file paths
    const { stripeAccountId: _account, ...seller } = product.seller
    const files = product.files.map(({ filePath: _path, ...file }) => file)
    return jsonResponse({ product: { ...product, seller, files }, related, sellerStripeReady, sellerStripeStatus })
  } catch (e) {
    return errorResponse(e)
  }
}
