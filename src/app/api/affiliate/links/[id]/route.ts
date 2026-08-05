import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { requireSeller } from '@/lib/auth'

export const runtime = 'nodejs'

interface Params { params: Promise<{ id: string }> }

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const { seller } = await requireSeller()
    const { id } = await params
    const link = await db.affiliateLink.findUnique({ where: { id } })
    if (!link) throw new FriendlyError('NOT_FOUND', 'Affiliate link not found.', 404)
    if (link.sellerId !== seller.id) throw new FriendlyError('FORBIDDEN', 'Not your link.', 403)
    await db.affiliateLink.delete({ where: { id } })
    return jsonResponse({ message: 'Affiliate link deleted.' })
  } catch (e) {
    return errorResponse(e)
  }
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const { seller } = await requireSeller()
    const { id } = await params
    const body = await req.json().catch(() => ({}))
    const link = await db.affiliateLink.findUnique({ where: { id } })
    if (!link) throw new FriendlyError('NOT_FOUND', 'Affiliate link not found.', 404)
    if (link.sellerId !== seller.id) throw new FriendlyError('FORBIDDEN', 'Not your link.', 403)
    const data: Record<string, unknown> = {}
    if (typeof body.commissionPercent === 'number') data.commissionPercent = Math.max(1, Math.min(50, body.commissionPercent))
    if (typeof body.status === 'string' && ['active', 'suspended'].includes(body.status)) data.status = body.status
    const updated = await db.affiliateLink.update({ where: { id }, data })
    return jsonResponse({ link: updated })
  } catch (e) {
    return errorResponse(e)
  }
}
