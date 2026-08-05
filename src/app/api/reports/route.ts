import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { getCurrentUser } from '@/lib/auth'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  try {
    const { profile } = await getCurrentUser()
    if (!profile) throw new FriendlyError('UNAUTHORIZED', 'Please sign in.', 401)
    const body = await req.json().catch(() => ({}))
    const productId = String(body.productId || '')
    const reason = String(body.reason || '').trim()
    const details = String(body.details || '').trim()
    if (!productId || !reason) throw new FriendlyError('MISSING_FIELDS', 'productId and reason required.', 400)
    const product = await db.product.findUnique({ where: { id: productId } })
    if (!product) throw new FriendlyError('NOT_FOUND', 'Product not found.', 404)
    const report = await db.report.create({
      data: { reporterId: profile.id, productId, reason, details, status: 'open' },
    })
    return jsonResponse({ report })
  } catch (e) {
    return errorResponse(e)
  }
}
