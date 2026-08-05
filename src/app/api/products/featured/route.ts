import { db } from '@/lib/db'
import { errorResponse, jsonResponse } from '@/lib/errors'

export const runtime = 'nodejs'

export async function GET() {
  try {
    const products = await db.product.findMany({
      where: { status: 'approved', isFeatured: true },
      take: 12,
      orderBy: { createdAt: 'desc' },
      include: { seller: { select: { storeName: true, storeSlug: true, verificationStatus: true } } },
    })
    return jsonResponse({ products })
  } catch (e) {
    return errorResponse(e)
  }
}
