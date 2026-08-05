import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { getCurrentUser } from '@/lib/auth'
import { createCheckoutSession, getPaymentMode, isStripeConfigured, calculatePlatformFee } from '@/lib/stripeService'

export const runtime = 'nodejs'

// Create a Stripe Checkout Session for purchasing a product.
// Does NOT create a purchase — that happens only in the Stripe webhook.
export async function POST(req: NextRequest) {
  try {
    // 1. Verify auth
    const { profile } = await getCurrentUser()
    if (!profile) throw new FriendlyError('UNAUTHORIZED', 'Please sign in to purchase.', 401)

    // 2. Check payment mode
    if (getPaymentMode() !== 'stripe') {
      throw new FriendlyError('PAYMENT_MODE', 'Stripe payments are not enabled. Set PAYMENT_MODE=stripe.', 400)
    }
    if (!isStripeConfigured()) {
      throw new FriendlyError('STRIPE_NOT_CONFIGURED', 'Stripe is not configured. Add STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET.', 500)
    }

    // 3. Parse body
    const body = await req.json().catch(() => ({}))
    const productId = String(body.productId || '')
    const licenseAgreed = body.licenseAgreed === true
    const affiliateCode = body.affiliateCode ? String(body.affiliateCode) : null

    if (!productId) throw new FriendlyError('MISSING_PRODUCT', 'Product ID required.', 400)
    if (!licenseAgreed) throw new FriendlyError('LICENSE_NOT_AGREED', 'You must agree to the license terms to continue.', 400)

    // 4. Fetch product + seller
    const product = await db.product.findUnique({
      where: { id: productId },
      include: { seller: true, files: true },
    })
    if (!product) throw new FriendlyError('NOT_FOUND', 'Product not found.', 404)
    if (product.status !== 'approved') throw new FriendlyError('NOT_AVAILABLE', 'This product is not available for purchase.', 400)

    // 5. Buyer cannot buy own product
    if (product.seller.userId === profile.id) {
      throw new FriendlyError('OWN_PRODUCT', 'You cannot buy your own product.', 400)
    }

    // 6. Check if already owned
    const existing = await db.purchase.findFirst({
      where: { buyerId: profile.id, productId, paymentStatus: 'paid' },
    })
    if (existing) throw new FriendlyError('ALREADY_OWNED', 'You already own this product.', 409)

    // 7. Check product has a paid file
    const hasPaidFile = product.files.some((f) => !f.isPreview)
    if (!hasPaidFile && !product.isFree) {
      throw new FriendlyError('NO_FILE', 'This product does not have a downloadable file yet.', 400)
    }

    // 8. Free products don't need Stripe
    if (product.isFree || product.price === 0) {
      throw new FriendlyError('FREE_PRODUCT', 'Free products do not require checkout. Use the demo flow.', 400)
    }

    // 9. Verify seller Stripe Connect is ready
    if (!product.seller.stripeAccountId || !product.seller.stripeChargesEnabled) {
      throw new FriendlyError(
        'SELLER_STRIPE_NOT_READY',
        'Seller payouts are not ready yet. This product cannot be purchased right now.',
        400,
      )
    }

    // 10. Create Stripe Checkout Session with Connect transfer
    const result = await createCheckoutSession({
      productId: product.id,
      productTitle: product.title,
      productSlug: product.slug,
      amount: product.price,
      currency: product.currency,
      buyerId: profile.id,
      buyerEmail: profile.email,
      sellerId: product.sellerId,
      sellerStripeAccountId: product.seller.stripeAccountId,
      platformFeePercent: product.seller.platformFeePercent,
      licenseAgreed,
      affiliateCode,
    })

    return jsonResponse({
      checkoutUrl: result.checkoutUrl,
      sessionId: result.sessionId,
      message: 'Redirecting to Stripe Checkout...',
    })
  } catch (e) {
    return errorResponse(e)
  }
}
