import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { getCurrentUser } from '@/lib/auth'
import { trackEvent, AnalyticsEvents } from '@/lib/analytics'

export const runtime = 'nodejs'

export async function GET() {
  try {
    const { profile } = await getCurrentUser()
    if (!profile) return jsonResponse({ items: [] })
    const items = await db.wishlist.findMany({
      where: { userId: profile.id },
      include: { product: { include: { seller: { select: { storeName: true, storeSlug: true } } } } },
      orderBy: { createdAt: 'desc' },
    })
    return jsonResponse({ items })
  } catch (e) {
    return errorResponse(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    const { profile } = await getCurrentUser()
    if (!profile) throw new FriendlyError('UNAUTHORIZED', 'Please sign in.', 401)
    const body = await req.json().catch(() => ({}))
    const productId = String(body.productId || '')
    if (!productId) throw new FriendlyError('MISSING_PRODUCT', 'productId required.', 400)

    const product = await db.product.findUnique({ where: { id: productId } })
    if (!product) throw new FriendlyError('NOT_FOUND', 'Product not found.', 404)

    const existing = await db.wishlist.findUnique({
      where: { userId_productId: { userId: profile.id, productId } },
    })
    if (existing) {
      await db.wishlist.delete({ where: { id: existing.id } })
      await trackEvent({ event: AnalyticsEvents.WISHLIST_REMOVE, userId: profile.id, entityType: 'product', entityId: productId })
      return jsonResponse({ wishlisted: false })
    }
    await db.wishlist.create({ data: { userId: profile.id, productId } })
    await trackEvent({ event: AnalyticsEvents.WISHLIST_ADD, userId: profile.id, entityType: 'product', entityId: productId })
    return jsonResponse({ wishlisted: true })
  } catch (e) {
    return errorResponse(e)
  }
}
