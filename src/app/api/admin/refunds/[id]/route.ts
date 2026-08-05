import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { requireAdmin } from '@/lib/auth'
import { trackEvent, AnalyticsEvents } from '@/lib/analytics'
import { getPaymentMode, isStripeConfigured, createStripeRefund } from '@/lib/stripeService'

export const runtime = 'nodejs'

interface Params { params: Promise<{ id: string }> }

// Approve / reject / process a refund request
export async function POST(req: NextRequest, { params }: Params) {
  try {
    const admin = await requireAdmin()
    const { id } = await params
    const body = await req.json().catch(() => ({}))
    const action = String(body.action || '') // approve | reject | process
    const adminNote = body.adminNote ? String(body.adminNote) : null

    const rr = await db.refundRequest.findUnique({
      where: { id },
      include: { purchase: true },
    })
    if (!rr) throw new FriendlyError('NOT_FOUND', 'Refund request not found.', 404)

    let status = rr.status
    if (action === 'approve') status = 'approved'
    else if (action === 'reject') status = 'rejected'
    else if (action === 'process') status = 'processed'
    else throw new FriendlyError('INVALID_ACTION', 'action must be approve | reject | process', 400)

    if (action === 'process') {
      const purchase = rr.purchase

      // If Stripe mode and purchase was paid via Stripe, call Stripe refund API
      if (getPaymentMode() === 'stripe' && isStripeConfigured() && purchase?.paymentProvider === 'stripe' && purchase?.stripePaymentIntent) {
        try {
          await createStripeRefund(purchase.stripePaymentIntent)
        } catch (refundErr) {
          // Stripe refund failed — do NOT mark as refunded
          console.error('[Refund] Stripe refund failed:', refundErr)
          throw new FriendlyError(
            'STRIPE_REFUND_FAILED',
            `Stripe refund failed: ${refundErr instanceof Error ? refundErr.message : 'Unknown error'}. The refund has not been processed.`,
            500,
          )
        }
      }

      // Reverse the purchase status (works for both demo and Stripe)
      await db.purchase.update({
        where: { id: rr.purchaseId },
        data: { paymentStatus: 'refunded' },
      })

      // Reverse seller earnings
      const earnings = await db.sellerEarning.findMany({
        where: { purchaseId: rr.purchaseId },
      })
      for (const se of earnings) {
        await db.sellerEarning.update({ where: { id: se.id }, data: { status: 'reversed' } })
      }

      // Reverse affiliate conversions
      await db.affiliateConversion.updateMany({
        where: { purchaseId: rr.purchaseId },
        data: { status: 'reversed' },
      })
    }

    const updated = await db.refundRequest.update({
      where: { id },
      data: { status, adminNote },
    })

    await db.moderationLog.create({
      data: { adminId: admin.id, action: `refund_${action}`, targetType: 'refund', targetId: id, reason: adminNote || undefined },
    })
    await trackEvent({ event: AnalyticsEvents.REFUND_PROCESSED, userId: admin.id, entityType: 'refund', entityId: id, metadata: { action } })

    return jsonResponse({
      refundRequest: updated,
      message: `Refund ${status}.` + (action === 'process' && rr.purchase?.paymentProvider === 'stripe' ? ' Stripe refund processed.' : ''),
    })
  } catch (e) {
    return errorResponse(e)
  }
}
