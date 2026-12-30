import { db } from '@/lib/db'
import { errorResponse, jsonResponse } from '@/lib/errors'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Public: the store the menu links to. It is the active store with the most
// approved products, or null when no store has any.
export async function GET() {
  try {
    const [top] = await db.product.groupBy({
      by: ['sellerId'],
      where: { status: 'approved', seller: { sellerStatus: 'active' } },
      _count: { sellerId: true },
      orderBy: [{ _count: { sellerId: 'desc' } }, { sellerId: 'asc' }],
      take: 1,
    })
    const store = top
      ? await db.sellerProfile.findUnique({
          where: { id: top.sellerId },
          select: { storeName: true, storeSlug: true },
        })
      : null
    return jsonResponse({ store })
  } catch (e) {
    return errorResponse(e)
  }
}
