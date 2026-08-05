import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { requireAdmin } from '@/lib/auth'
import { trackEvent, AnalyticsEvents } from '@/lib/analytics'

export const runtime = 'nodejs'

interface Params { params: Promise<{ id: string }> }

// Perform a moderation action on a single product
export async function POST(req: NextRequest, { params }: Params) {
  try {
    const admin = await requireAdmin()
    const { id } = await params
    const body = await req.json().catch(() => ({}))
    const action = String(body.action || '')
    const reason = String(body.reason || '')
    const allowed = ['approve', 'reject', 'suspend', 'restore', 'feature', 'unfeature', 'delete']
    if (!allowed.includes(action)) throw new FriendlyError('INVALID_ACTION', `Action must be one of: ${allowed.join(', ')}`, 400)

    const product = await db.product.findUnique({ where: { id } })
    if (!product) throw new FriendlyError('NOT_FOUND', 'Product not found.', 404)

    let newStatus: string | undefined
    let message = ''
    switch (action) {
      case 'approve': newStatus = 'approved'; message = 'Product approved.'; break
      case 'reject': newStatus = 'rejected'; message = 'Product rejected.'; break
      case 'suspend': newStatus = 'suspended'; message = 'Product suspended.'; break
      case 'restore': newStatus = 'approved'; message = 'Product restored.'; break
      case 'feature': await db.product.update({ where: { id }, data: { isFeatured: true } }); message = 'Product featured.'; break
      case 'unfeature': await db.product.update({ where: { id }, data: { isFeatured: false } }); message = 'Product unfeatured.'; break
      case 'delete':
        await db.product.delete({ where: { id } })
        await db.moderationLog.create({ data: { adminId: admin.id, action: 'delete', targetType: 'product', targetId: id, reason } })
        await trackEvent({ event: AnalyticsEvents.ADMIN_ACTION, userId: admin.id, entityType: 'product', entityId: id, metadata: { action, reason } })
        return jsonResponse({ message })
    }

    if (newStatus) {
      await db.product.update({ where: { id }, data: { status: newStatus } })
    }
    await db.moderationLog.create({ data: { adminId: admin.id, action, targetType: 'product', targetId: id, reason } })
    await trackEvent({ event: AnalyticsEvents.ADMIN_ACTION, userId: admin.id, entityType: 'product', entityId: id, metadata: { action, reason, newStatus } })

    return jsonResponse({ message })
  } catch (e) {
    return errorResponse(e)
  }
}
