import { db } from '@/lib/db'
import { errorResponse, jsonResponse } from '@/lib/errors'
import { CATEGORIES } from '@/lib/categories'

export const runtime = 'nodejs'

export async function GET() {
  try {
    let rows = await db.category.findMany({ orderBy: { name: 'asc' } })
    if (rows.length === 0) {
      for (const c of CATEGORIES) {
        await db.category.upsert({
          where: { id: c.id },
          update: {},
          create: { id: c.id, name: c.name, description: c.description, icon: c.icon },
        })
      }
      rows = await db.category.findMany({ orderBy: { name: 'asc' } })
    }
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
