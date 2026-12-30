import { db } from '@/lib/db'
import { errorResponse, jsonResponse } from '@/lib/errors'
import { ensureCategories } from '@/lib/categoryStore'

export const runtime = 'nodejs'

export async function GET() {
  try {
    await ensureCategories()
    const rows = await db.category.findMany({ orderBy: { name: 'asc' } })
    const counts = await db.product.groupBy({
      by: ['category'],
      where: { status: 'approved' },
      _count: { _all: true },
    })
    const countMap = new Map(
      (counts as unknown as Array<{ category: string | null; _count: { _all: number } }>).map((c) => [
        c.category || 'other',
        c._count._all,
      ]),
    )
    return jsonResponse({
      categories: rows.map((r) => ({ ...r, productCount: countMap.get(r.id) || 0 })),
    })
  } catch (e) {
    return errorResponse(e)
  }
}
