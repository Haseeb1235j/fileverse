import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse } from '@/lib/errors'
import { requireAdmin } from '@/lib/auth'

export const runtime = 'nodejs'

// List products for moderation + overall stats
export async function GET(req: NextRequest) {
  try {
    await requireAdmin()
    const url = new URL(req.url)
    const status = url.searchParams.get('status') || 'all'
    const where: Record<string, unknown> = {}
    if (status !== 'all') where.status = status

    const products = await db.product.findMany({
      where,
      include: {
        seller: { select: { storeName: true, storeSlug: true, verificationStatus: true } },
        _count: { select: { reports: true, reviews: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    })

    const stats = {
      total: products.length,
      approved: products.filter((p) => p.status === 'approved').length,
      pending: products.filter((p) => p.status === 'pending').length,
      rejected: products.filter((p) => p.status === 'rejected').length,
      suspended: products.filter((p) => p.status === 'suspended').length,
      draft: products.filter((p) => p.status === 'draft').length,
    }

    return jsonResponse({ products, stats })
  } catch (e) {
    return errorResponse(e)
  }
}
