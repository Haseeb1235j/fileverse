import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { requireAdmin } from '@/lib/auth'

export const runtime = 'nodejs'

export async function GET() {
  try {
    await requireAdmin()
    const links = await db.affiliateLink.findMany({
      include: {
        product: { select: { title: true, slug: true } },
        seller: { select: { storeName: true, storeSlug: true } },
        _count: { select: { clicks: true, conversions: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    })
    const conversions = await db.affiliateConversion.findMany({
      include: { link: { include: { product: { select: { title: true } }, seller: { select: { storeName: true } } } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    })
    const totalLiability = conversions
      .filter((c) => c.status === 'pending' || c.status === 'held')
      .reduce((s, c) => s + c.commission, 0)
    return jsonResponse({ links, conversions, totalLiability })
  } catch (e) {
    return errorResponse(e)
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdmin()
    const body = await req.json().catch(() => ({}))
    const id = String(body.id || '')
    const action = String(body.action || '') // suspend | reactivate | reverse | mark_paid
    if (!id || !action) throw new FriendlyError('MISSING_FIELDS', 'id and action required.', 400)
    const link = await db.affiliateLink.findUnique({ where: { id } })
    if (!link) throw new FriendlyError('NOT_FOUND', 'Link not found.', 404)

    if (action === 'suspend') {
      await db.affiliateLink.update({ where: { id }, data: { status: 'suspended' } })
    } else if (action === 'reactivate') {
      await db.affiliateLink.update({ where: { id }, data: { status: 'active' } })
    } else if (action === 'reverse') {
      await db.affiliateConversion.updateMany({
        where: { affiliateLinkId: id, status: 'pending' },
        data: { status: 'reversed' },
      })
      await db.affiliateCommission.updateMany({
        where: { affiliateLinkId: id, status: 'pending' },
        data: { status: 'reversed' },
      })
    } else if (action === 'mark_paid') {
      await db.affiliateConversion.updateMany({
        where: { affiliateLinkId: id, status: 'pending' },
        data: { status: 'paid' },
      })
      await db.affiliateCommission.updateMany({
        where: { affiliateLinkId: id, status: 'pending' },
        data: { status: 'paid' },
      })
    } else {
      throw new FriendlyError('INVALID_ACTION', 'action must be suspend | reactivate | reverse | mark_paid', 400)
    }

    await db.moderationLog.create({
      data: { adminId: admin.id, action: `affiliate_${action}`, targetType: 'affiliate_link', targetId: id },
    })
    return jsonResponse({ message: `Affiliate link ${action} applied.` })
  } catch (e) {
    return errorResponse(e)
  }
}
