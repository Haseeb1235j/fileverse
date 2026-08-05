import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { getCurrentUser } from '@/lib/auth'
import { getPaymentMode } from '@/lib/payments'
import { createRazorpayOrder, isRazorpayConfigured, getRazorpayKeyId } from '@/lib/razorpayService'
import { trackEvent, AnalyticsEvents } from '@/lib/analytics'

export const runtime = 'nodejs'

// Create a Razorpay order for a product. Does NOT create a purchase —
// that happens only in the verified webhook after payment.captured.
export async function POST(req: NextRequest) {
  try {
    const { profile } = await getCurrentUser()
    if (!profile) throw new FriendlyError('UNAUTHORIZED', 'Please sign in to purchase.', 401)

    if (getPaymentMode() !== 'razorpay') {
      throw new FriendlyError('PAYMENT_MODE', 'Razorpay is not the active payment mode.', 400)
    }
    if (!isRazorpayConfigured()) {
      throw new FriendlyError('RAZORPAY_NOT_CONFIGURED', 'Razorpay is not configured.', 500)
    }

    const body = await req.json().catch(() => ({}))
    const productId = String(body.productId || '')
    const licenseAgreed = body.licenseAgreed === true
    const affiliateCode = body.affiliateCode ? String(body.affiliateCode) : ''

    if (!productId) throw new FriendlyError('MISSING_PRODUCT', 'Product ID required.', 400)
    if (!licenseAgreed) throw new FriendlyError('LICENSE_NOT_AGREED', 'You must agree to the license terms.', 400)

    const product = await db.product.findUnique({
      where: { id: productId },
      include: { seller: true, files: true },
    })
    if (!product) throw new FriendlyError('NOT_FOUND', 'Product not found.', 404)
    if (product.status !== 'approved') throw new FriendlyError('NOT_AVAILABLE', 'This product is not available.', 400)
    if (product.seller.userId === profile.id) throw new FriendlyError('OWN_PRODUCT', 'You cannot buy your own product.', 400)
    if (product.isFree || product.price === 0) throw new FriendlyError('FREE_PRODUCT', 'Free products do not require checkout.', 400)

    const owned = await db.purchase.findFirst({ where: { buyerId: profile.id, productId, paymentStatus: 'paid' } })
    if (owned) throw new FriendlyError('ALREADY_OWNED', 'You already own this product.', 409)

    const hasPaidFile = product.files.some((f) => !f.isPreview)
    if (!hasPaidFile) throw new FriendlyError('NO_FILE', 'This product has no downloadable file yet.', 400)

    // notes ride with the order and come back on the webhook — this is how the
    // webhook knows who bought what without trusting the browser.
    const order = await createRazorpayOrder({
      amount: product.price,
      currency: product.currency || 'INR',
      receipt: `fv_${productId.slice(0, 20)}_${Date.now()}`,
      notes: {
        buyerId: profile.id,
        productId: product.id,
        sellerId: product.sellerId,
        platformFeePercent: String(product.seller.platformFeePercent),
        affiliateCode,
      },
    })

    await trackEvent({ event: AnalyticsEvents.CHECKOUT_START, userId: profile.id, entityType: 'product', entityId: productId })

    return jsonResponse({
      orderId: order.orderId,
      amount: order.amount,          // paise
      currency: order.currency,
      keyId: getRazorpayKeyId(),     // publishable — needed to open the modal
      productTitle: product.title,
      buyerEmail: profile.email,
      buyerName: profile.fullName || profile.email,
    })
  } catch (e) {
    return errorResponse(e)
  }
}
