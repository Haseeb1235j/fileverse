import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { jsonResponse } from '@/lib/errors'
import { verifyWebhookSignature } from '@/lib/razorpayService'
import { finalizePurchase } from '@/lib/finalizePurchase'

export const runtime = 'nodejs'

// Razorpay webhook — the SOURCE OF TRUTH for payment.
// The browser success callback is never trusted; the buyer's library unlocks
// (a paid Purchase row is created) ONLY here, after the signature is verified.
export async function POST(req: NextRequest) {
  // Read the RAW body — signature is HMAC of the exact bytes.
  const rawBody = await req.text()
  const signature = req.headers.get('x-razorpay-signature') || ''

  if (!verifyWebhookSignature(rawBody, signature)) {
    return jsonResponse({ error: 'Invalid signature' }, 400)
  }

  let event: {
    event: string
    payload?: {
      payment?: { entity?: Record<string, unknown> }
      refund?: { entity?: Record<string, unknown> }
    }
  }
  try {
    event = JSON.parse(rawBody)
  } catch {
    return jsonResponse({ error: 'Invalid JSON' }, 400)
  }

  try {
    // ── Payment captured → finalize the purchase ──
    if (event.event === 'payment.captured' || event.event === 'order.paid') {
      const payment = event.payload?.payment?.entity as Record<string, unknown> | undefined
      if (!payment) return jsonResponse({ received: true, warning: 'no payment entity' })

      const notes = (payment.notes || {}) as Record<string, string>
      const buyerId = notes.buyerId
      const productId = notes.productId
      const sellerId = notes.sellerId
      if (!buyerId || !productId || !sellerId) {
        return jsonResponse({ received: true, warning: 'missing notes' })
      }

      const amountPaise = Number(payment.amount || 0)
      const result = await finalizePurchase({
        buyerId,
        productId,
        sellerId,
        amount: amountPaise / 100,
        currency: String(payment.currency || 'INR'),
        platformFeePercent: Number(notes.platformFeePercent || 15),
        provider: 'razorpay',
        razorpayOrderId: String(payment.order_id || ''),
        razorpayPaymentId: String(payment.id || ''),
        affiliateCode: notes.affiliateCode || null,
      })
      return jsonResponse({ received: true, purchaseId: result.purchaseId, duplicate: result.duplicate })
    }

    // ── Refund processed → reverse the purchase ──
    if (event.event === 'refund.processed') {
      const refund = event.payload?.refund?.entity as Record<string, unknown> | undefined
      const paymentId = refund ? String(refund.payment_id || '') : ''
      if (!paymentId) return jsonResponse({ received: true, warning: 'no payment_id' })

      const purchase = await db.purchase.findFirst({ where: { razorpayPaymentId: paymentId } })
      if (!purchase) return jsonResponse({ received: true, warning: 'no purchase for payment' })
      if (purchase.paymentStatus === 'refunded') {
        return jsonResponse({ received: true, duplicate: true })
      }

      await db.purchase.update({ where: { id: purchase.id }, data: { paymentStatus: 'refunded' } })
      const earnings = await db.sellerEarning.findMany({ where: { purchaseId: purchase.id } })
      for (const se of earnings) {
        await db.sellerEarning.update({ where: { id: se.id }, data: { status: 'reversed' } })
      }
      await db.affiliateConversion.updateMany({ where: { purchaseId: purchase.id }, data: { status: 'reversed' } })
      return jsonResponse({ received: true, refunded: purchase.id })
    }

    // Any other event — acknowledge so Razorpay stops retrying.
    return jsonResponse({ received: true, ignored: event.event })
  } catch (e) {
    // Return 500 so Razorpay retries (unless it was a genuine duplicate).
    console.error('[Razorpay webhook] error:', e)
    return jsonResponse({ error: 'Webhook processing failed' }, 500)
  }
}
