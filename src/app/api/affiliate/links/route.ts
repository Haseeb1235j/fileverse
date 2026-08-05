import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { requireSeller } from '@/lib/auth'
import { trackEvent, AnalyticsEvents } from '@/lib/analytics'
import crypto from 'crypto'

export const runtime = 'nodejs'

export async function GET() {
  try {
    const { seller } = await requireSeller()
    const links = await db.affiliateLink.findMany({
      where: { sellerId: seller.id },
      include: {
        product: { select: { title: true, slug: true } },
        _count: { select: { clicks: true, conversions: true } },
      },
      orderBy: { createdAt: 'desc' },
    })
    const withStats = await Promise.all(
      links.map(async (l) => {
        const conversions = await db.affiliateConversion.findMany({
          where: { affiliateLinkId: l.id },
        })
        const totalCommission = conversions.reduce((s, c) => s + c.commission, 0)
        const pending = conversions.filter((c) => c.status === 'pending').reduce((s, c) => s + c.commission, 0)
        const paid = conversions.filter((c) => c.status === 'paid').reduce((s, c) => s + c.commission, 0)
        return { ...l, totalClicks: l._count.clicks, totalConversions: l._count.conversions, totalCommission, pendingCommission: pending, paidCommission: paid }
      }),
    )
    return jsonResponse({ links: withStats })
  } catch (e) {
    return errorResponse(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    const { seller } = await requireSeller()
    const body = await req.json().catch(() => ({}))
    const productId = String(body.productId || '')
    const commissionPercent = Math.max(1, Math.min(50, Number(body.commissionPercent) || 10))
    if (!productId) throw new FriendlyError('MISSING_PRODUCT', 'productId required.', 400)

    const product = await db.product.findFirst({ where: { id: productId, sellerId: seller.id } })
    if (!product) throw new FriendlyError('NOT_FOUND', 'Product not found in your store.', 404)

    const code = `${product.slug.slice(0, 12)}-${crypto.randomBytes(3).toString('hex')}`
    const link = await db.affiliateLink.create({
      data: { sellerId: seller.id, productId, code, commissionPercent, status: 'active' },
    })
    return jsonResponse({ link })
  } catch (e) {
    return errorResponse(e)
  }
}
