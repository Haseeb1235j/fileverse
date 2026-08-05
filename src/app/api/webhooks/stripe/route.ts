import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { jsonResponse } from '@/lib/errors'
import { verifyWebhookSignature, calculatePlatformFee, calculateSellerEarning, isStripeConfigured } from '@/lib/stripeService'
import { generateLicenseKey } from '@/lib/license'
import { generateReceiptNumber } from '@/lib/finance'
import { trackEvent, AnalyticsEvents } from '@/lib/analytics'

export const runtime = 'nodejs'

// Stripe webhook — creates purchase ONLY after verified checkout.session.completed
// This is the ONLY place production purchases are created.
// The frontend NEVER creates a production purchase.
export async function POST(req: NextRequest) {
  // 1. Check Stripe is configured
  if (!isStripeConfigured()) {
    return jsonResponse({ error: 'Stripe not configured' }, 500)
  }

  // 2. Read raw body + signature
  const rawBody = await req.text()
  const signature = req.headers.get('stripe-signature') || ''

  // 3. Verify webhook signature
  let event
  try {
    event = verifyWebhookSignature(rawBody, signature)
  } catch {
    return jsonResponse({ error: 'Invalid signature' }, 400)
  }

  // 4. Handle checkout.session.completed
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as {
      id: string
      payment_intent: string | null
      amount_total: number | null
      currency: string | null
      metadata: Record<string, string> | null
      customer_email: string | null
    }

    const metadata = session.metadata || {}
    const buyerId = metadata.buyerId
    const productId = metadata.productId
    const sellerId = metadata.sellerId
    const platformFeePercent = Number(metadata.platformFeePercent || 15)
    const affiliateCode = metadata.affiliateCode || null

    if (!buyerId || !productId || !sellerId) {
      console.error('[Stripe Webhook] Missing metadata in session:', session.id)
      return jsonResponse({ error: 'Missing metadata' }, 400)
    }

    // 5. Idempotency check — don't create duplicate purchases
    const existing = await db.purchase.findUnique({
      where: { stripeSessionId: session.id },
    })
    if (existing) {
      // Already processed — return OK
      return jsonResponse({ received: true, duplicate: true, purchaseId: existing.id })
    }

    // 6. Fetch product for amount
    const product = await db.product.findUnique({ where: { id: productId } })
    if (!product) {
      console.error('[Stripe Webhook] Product not found:', productId)
      return jsonResponse({ error: 'Product not found' }, 404)
    }

    const amount = product.price
    const platformFee = calculatePlatformFee(amount, platformFeePercent)
    const sellerEarning = calculateSellerEarning(amount, platformFeePercent)

    // 7. Create purchase
    const purchase = await db.purchase.create({
      data: {
        buyerId,
        productId,
        sellerId,
        amount,
        currency: product.currency,
        platformFee,
        sellerEarning,
        paymentStatus: 'paid',
        paymentProvider: 'stripe',
        receiptId: generateReceiptNumber(),
        paymentReference: session.payment_intent || session.id,
        stripeSessionId: session.id,
        stripePaymentIntent: session.payment_intent,
        affiliateCode: affiliateCode || null,
      },
    })

    // 8. Create receipt
    const buyer = await db.profile.findUnique({ where: { id: buyerId } })
    await db.receipt.create({
      data: {
        purchaseId: purchase.id,
        receiptNo: purchase.receiptId || generateReceiptNumber(),
        buyerName: buyer?.fullName || buyer?.email || session.customer_email || 'Buyer',
        sellerName: (await db.sellerProfile.findUnique({ where: { id: sellerId } }))?.storeName || 'Seller',
        productName: product.title,
        amount,
        currency: product.currency,
        platformFee,
        sellerEarning,
      },
    })

    // 9. Create license key
    await db.licenseKey.create({
      data: {
        purchaseId: purchase.id,
        key: generateLicenseKey(),
        productId,
        buyerId,
        licenseType: product.licenseType,
      },
    })

    // 10. Create seller earning
    await db.sellerEarning.create({
      data: {
        sellerId,
        purchaseId: purchase.id,
        grossAmount: amount,
        platformFee,
        netAmount: sellerEarning,
        status: 'available',
      },
    })

    // 11. Increment sales count
    await db.product.update({
      where: { id: productId },
      data: { salesCount: { increment: 1 } },
    })
    await db.sellerProfile.update({
      where: { id: sellerId },
      data: { totalSales: { increment: 1 }, totalEarnings: { increment: sellerEarning } },
    })

    // 12. Affiliate conversion
    if (affiliateCode) {
      const link = await db.affiliateLink.findUnique({ where: { code: affiliateCode } })
      if (link && link.productId === productId && link.status === 'active') {
        const commission = +(sellerEarning * (link.commissionPercent / 100)).toFixed(2)
        await db.affiliateConversion.create({
          data: { affiliateLinkId: link.id, purchaseId: purchase.id, amount, commission, status: 'pending' },
        })
        await db.affiliateCommission.create({
          data: { affiliateLinkId: link.id, amount: commission, status: 'pending' },
        })
      }
    }

    // 13. Analytics event
    await trackEvent({
      event: AnalyticsEvents.PURCHASE_SUCCESS,
      userId: buyerId,
      entityType: 'purchase',
      entityId: purchase.id,
      metadata: { provider: 'stripe', sessionId: session.id },
    })

    return jsonResponse({ received: true, purchaseId: purchase.id })
  }

  // 5. Handle charge.refunded (direct Stripe Dashboard refunds)
  if (event.type === 'charge.refunded') {
    const charge = event.data.object as {
      payment_intent: string | null
      amount_refunded: number | null
      id: string
    }

    const paymentIntentId = charge.payment_intent
    if (!paymentIntentId) {
      console.warn('[Stripe Webhook] charge.refunded has no payment_intent')
      return jsonResponse({ received: true, warning: 'No payment_intent in charge' })
    }

    // Find purchase by stripePaymentIntent
    const purchase = await db.purchase.findFirst({
      where: { stripePaymentIntent: paymentIntentId },
    })

    if (!purchase) {
      console.warn(`[Stripe Webhook] No purchase found for payment_intent: ${paymentIntentId}`)
      return jsonResponse({ received: true, warning: 'No purchase found for this payment intent' })
    }

    // Idempotency: if already refunded, do nothing
    if (purchase.paymentStatus === 'refunded') {
      return jsonResponse({ received: true, duplicate: true, purchaseId: purchase.id, message: 'Already refunded' })
    }

    // Reverse purchase status
    await db.purchase.update({
      where: { id: purchase.id },
      data: { paymentStatus: 'refunded' },
    })

    // Reverse seller earnings
    const earnings = await db.sellerEarning.findMany({
      where: { purchaseId: purchase.id },
    })
    for (const se of earnings) {
      if (se.status !== 'reversed') {
        await db.sellerEarning.update({ where: { id: se.id }, data: { status: 'reversed' } })
      }
    }

    // Reverse affiliate conversions
    await db.affiliateConversion.updateMany({
      where: { purchaseId: purchase.id, status: { not: 'reversed' } },
      data: { status: 'reversed' },
    })

    // Update refund request if one exists and is open
    const refundReq = await db.refundRequest.findUnique({ where: { purchaseId: purchase.id } })
    if (refundReq && refundReq.status === 'open') {
      await db.refundRequest.update({
        where: { id: refundReq.id },
        data: { status: 'processed', adminNote: 'Auto-processed via Stripe charge.refunded webhook' },
      })
    }

    // Create audit log
    await db.moderationLog.create({
      data: {
        adminId: null,
        action: 'refund_detected_stripe_webhook',
        targetType: 'purchase',
        targetId: purchase.id,
        reason: `Stripe charge.refunded for payment_intent ${paymentIntentId}`,
      },
    })

    // Analytics event
    await trackEvent({
      event: AnalyticsEvents.REFUND_PROCESSED,
      userId: purchase.buyerId,
      entityType: 'purchase',
      entityId: purchase.id,
      metadata: { source: 'stripe_webhook', chargeId: charge.id },
    })

    console.log(`[Stripe Webhook] Refund processed for purchase ${purchase.id} via charge.refunded`)
    return jsonResponse({ received: true, purchaseId: purchase.id, refunded: true })
  }

  // Unhandled event type
  return jsonResponse({ received: true, type: event.type })
}
