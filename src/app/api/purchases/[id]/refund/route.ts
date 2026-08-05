import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { getCurrentUser } from '@/lib/auth'
import { trackEvent, AnalyticsEvents } from '@/lib/analytics'

export const runtime = 'nodejs'

interface Params { params: Promise<{ id: string }> }

// Request a refund
export async function POST(req: NextRequest, { params }: Params) {
  try {
    const { id } = await params
    const { profile } = await getCurrentUser()
    if (!profile) throw new FriendlyError('UNAUTHORIZED', 'Please sign in.', 401)
    const body = await req.json().catch(() => ({}))
    const reason = String(body.reason || '').trim()
    const details = String(body.details || '').trim()
    if (!reason) throw new FriendlyError('MISSING_REASON', 'A reason is required.', 400)

    const purchase = await db.purchase.findUnique({ where: { id } })
    if (!purchase) throw new FriendlyError('NOT_FOUND', 'Purchase not found.', 404)
    if (purchase.buyerId !== profile.id) throw new FriendlyError('FORBIDDEN', 'Not your purchase.', 403)
    if (purchase.paymentStatus !== 'paid') {
      throw new FriendlyError('NOT_REFUNDABLE', 'This purchase is not eligible for a refund.', 400)
    }

    const existing = await db.refundRequest.findUnique({ where: { purchaseId: id } })
    if (existing) throw new FriendlyError('ALREADY_REQUESTED', 'A refund request already exists for this purchase.', 409)

    const rr = await db.refundRequest.create({
      data: { purchaseId: id, buyerId: profile.id, reason, details, status: 'open', amount: purchase.amount },
    })
    await trackEvent({ event: AnalyticsEvents.REFUND_REQUESTED, userId: profile.id, entityType: 'purchase', entityId: id })
    return jsonResponse({ refundRequest: rr })
  } catch (e) {
    return errorResponse(e)
  }
}
