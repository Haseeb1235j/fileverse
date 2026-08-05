import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { trackEvent, AnalyticsEvents } from '@/lib/analytics'

export const runtime = 'nodejs'

// Track affiliate click (called from product page when ?ref=CODE is present)
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const code = String(body.code || '').trim()
    if (!code) throw new FriendlyError('MISSING_CODE', 'Affiliate code required.', 400)

    const link = await db.affiliateLink.findUnique({
      where: { code },
      include: { product: { select: { id: true, title: true } } },
    })
    if (!link || link.status !== 'active') {
      throw new FriendlyError('NOT_FOUND', 'Affiliate link not found or suspended.', 404)
    }

    const headers = req.headers
    const click = await db.affiliateClick.create({
      data: {
        affiliateLinkId: link.id,
        visitorIp: headers.get('x-forwarded-for') || null,
        userAgent: headers.get('user-agent') || null,
        referrer: headers.get('referer') || null,
      },
    })
    await trackEvent({ event: AnalyticsEvents.AFFILIATE_CLICK, entityType: 'affiliate_link', entityId: link.id })
    return jsonResponse({ click, product: link.product })
  } catch (e) {
    return errorResponse(e)
  }
}
