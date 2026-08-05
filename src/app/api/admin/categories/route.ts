import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { requireAdmin } from '@/lib/auth'
import { CATEGORIES } from '@/lib/categories'

export const runtime = 'nodejs'

export async function GET() {
  try {
    await requireAdmin()
    const rows = await db.category.findMany({ orderBy: { name: 'asc' } })
    return jsonResponse({ categories: rows, presets: CATEGORIES })
  } catch (e) {
    return errorResponse(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin()
    const body = await req.json().catch(() => ({}))
    const id = String(body.id || '').toLowerCase().replace(/[^a-z0-9_]+/g, '_')
    const name = String(body.name || '').trim()
    if (!id || !name) throw new FriendlyError('MISSING_FIELDS', 'id and name required.', 400)
    const cat = await db.category.upsert({
      where: { id },
      update: { name, description: body.description ? String(body.description) : null, icon: body.icon ? String(body.icon) : null },
      create: { id, name, description: body.description ? String(body.description) : null, icon: body.icon ? String(body.icon) : null },
    })
    return jsonResponse({ category: cat })
  } catch (e) {
    return errorResponse(e)
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await requireAdmin()
    const url = new URL(req.url)
    const id = url.searchParams.get('id')
    if (!id) throw new FriendlyError('MISSING_ID', 'id required.', 400)
    await db.category.delete({ where: { id } })
    return jsonResponse({ message: 'Category deleted.' })
  } catch (e) {
    return errorResponse(e)
  }
}
