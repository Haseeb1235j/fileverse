import { db } from '@/lib/db'
import { errorResponse, jsonResponse } from '@/lib/errors'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Public marketplace totals, counted from the database.
export async function GET() {
  try {
    const [products, sellers, sales, rating] = await Promise.all([
      db.product.count({ where: { status: 'approved' } }),
      db.sellerProfile.count({ where: { sellerStatus: 'active' } }),
      db.purchase.count({ where: { paymentStatus: 'paid' } }),
      db.review.aggregate({ _avg: { rating: true }, _count: { _all: true } }),
    ])
    return jsonResponse({
      products,
      sellers,
      sales,
      reviews: rating._count._all,
      averageRating: rating._avg.rating === null ? null : Math.round(rating._avg.rating * 10) / 10,
    })
  } catch (e) {
    return errorResponse(e)
  }
}
