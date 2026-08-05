import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { getCurrentUser } from '@/lib/auth'
import { trackEvent, AnalyticsEvents } from '@/lib/analytics'

export const runtime = 'nodejs'

interface Params { params: Promise<{ id: string }> }

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const { id } = await params
    const reviews = await db.review.findMany({
      where: { productId: id },
      orderBy: { createdAt: 'desc' },
    })
    return jsonResponse({ reviews })
  } catch (e) {
    return errorResponse(e)
  }
}

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const { id } = await params
    const { profile } = await getCurrentUser()
    if (!profile) throw new FriendlyError('UNAUTHORIZED', 'Please sign in to leave a review.', 401)

    const product = await db.product.findUnique({ where: { id } })
    if (!product) throw new FriendlyError('NOT_FOUND', 'Product not found.', 404)

    const purchase = await db.purchase.findFirst({
      where: { productId: id, buyerId: profile.id, paymentStatus: 'paid' },
    })
    if (!purchase) {
      throw new FriendlyError('NOT_PURCHASED', 'You can only review products you have purchased.', 403)
    }

    const body = await req.json().catch(() => ({}))
    const rating = Math.max(1, Math.min(5, Number(body.rating) || 5))
    const comment = String(body.comment || '').trim().slice(0, 4000)

    const existing = await db.review.findFirst({ where: { productId: id, buyerId: profile.id } })
    if (existing) throw new FriendlyError('ALREADY_REVIEWED', 'You have already reviewed this product.', 409)

    const review = await db.review.create({
      data: {
        buyerId: profile.id,
        productId: id,
        rating,
        comment,
        buyerName: profile.fullName || profile.email,
      },
    })

    // update product rating
    const all = await db.review.findMany({ where: { productId: id }, select: { rating: true } })
    const avg = all.reduce((s, r) => s + r.rating, 0) / (all.length || 1)
    await db.product.update({
      where: { id },
      data: { ratingAverage: Math.round(avg * 10) / 10, ratingCount: all.length },
    })

    return jsonResponse({ review })
  } catch (e) {
    return errorResponse(e)
  }
}
