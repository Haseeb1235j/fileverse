import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { requireAdmin } from '@/lib/auth'

export const runtime = 'nodejs'

export async function GET() {
  try {
    await requireAdmin()
    const payouts = await db.payoutLog.findMany({
      include: { seller: { select: { storeName: true, storeSlug: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    })
    return jsonResponse({ payouts })
  } catch (e) {
    return errorResponse(e)
  }
}

// Trigger payout sync (mock). In production, calls Stripe payout sync Edge Function.
export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin()
    const body = await req.json().catch(() => ({}))
    const sellerId = String(body.sellerId || '')
    if (!sellerId) throw new FriendlyError('MISSING_SELLER', 'sellerId required.', 400)

    const earnings = await db.sellerEarning.findMany({
      where: { sellerId, status: 'available' },
    })
    const amount = earnings.reduce((s, e) => s + e.netAmount, 0)
    if (amount <= 0) return jsonResponse({ message: 'No available earnings to pay out.' })

    await db.payoutLog.create({
      data: { sellerId, amount, status: 'paid', reference: `demo_payout_${Date.now()}`, note: 'Demo payout' },
    })
    await db.payout.create({
      data: { sellerId, amount, status: 'paid', stripeTransferId: `tr_demo_${Date.now()}` },
    })
    for (const e of earnings) {
      await db.sellerEarning.update({ where: { id: e.id }, data: { status: 'paid' } })
    }
    await db.moderationLog.create({
      data: { adminId: admin.id, action: 'payout_sync', targetType: 'seller', targetId: sellerId, reason: `Demo payout of ${amount}` },
    })
    return jsonResponse({ message: 'Payout processed (demo).', amount })
  } catch (e) {
    return errorResponse(e)
  }
}
