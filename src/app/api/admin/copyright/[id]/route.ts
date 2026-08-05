import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { requireAdmin } from '@/lib/auth'
import { trackEvent, AnalyticsEvents } from '@/lib/analytics'

export const runtime = 'nodejs'

interface Params { params: Promise<{ id: string }> }

// Accept | reject | resolve a copyright claim
export async function POST(req: NextRequest, { params }: Params) {
  try {
    const admin = await requireAdmin()
    const { id } = await params
    const body = await req.json().catch(() => ({}))
    const action = String(body.action || '') // accept | reject | resolve | suspend_product
    const resolutionNote = body.resolutionNote ? String(body.resolutionNote) : null
    if (!['accept', 'reject', 'resolve', 'suspend_product'].includes(action)) {
      throw new FriendlyError('INVALID_ACTION', 'action must be accept | reject | resolve | suspend_product', 400)
    }
    const claim = await db.copyrightClaim.findUnique({ where: { id } })
    if (!claim) throw new FriendlyError('NOT_FOUND', 'Claim not found.', 404)

    const status = action === 'accept' ? 'accepted' : action === 'reject' ? 'rejected' : 'resolved'
    await db.copyrightClaim.update({ where: { id }, data: { status, resolutionNote } })
    if (action === 'suspend_product') {
      await db.product.update({ where: { id: claim.productId }, data: { status: 'suspended' } })
      await db.contentPolicyAction.create({
        data: { productId: claim.productId, action: 'takedown', reason: `Copyright claim ${claim.id}`, adminId: admin.id },
      })
    }
    await db.moderationLog.create({
      data: { adminId: admin.id, action: `copyright_${action}`, targetType: 'copyright_claim', targetId: id, reason: resolutionNote || undefined },
    })
    await trackEvent({ event: AnalyticsEvents.ADMIN_ACTION, userId: admin.id, entityType: 'copyright_claim', entityId: id, metadata: { action } })
    return jsonResponse({ message: `Claim ${status}.` })
  } catch (e) {
    return errorResponse(e)
  }
}
