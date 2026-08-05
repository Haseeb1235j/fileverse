import { db } from '@/lib/db'
import { errorResponse, jsonResponse } from '@/lib/errors'
import { requireAdmin } from '@/lib/auth'

export const runtime = 'nodejs'

export async function GET() {
  try {
    await requireAdmin()
    const [
      productCount, approvedCount, pendingCount, sellerCount, buyerCount,
      purchaseCount, paidCount, refundedCount, refundRequestCount, disputeCount,
      copyrightCount, reportCount, affiliateLinkCount,
    ] = await Promise.all([
      db.product.count(),
      db.product.count({ where: { status: 'approved' } }),
      db.product.count({ where: { status: 'pending' } }),
      db.sellerProfile.count(),
      db.profile.count({ where: { role: 'buyer' } }),
      db.purchase.count(),
      db.purchase.count({ where: { paymentStatus: 'paid' } }),
      db.purchase.count({ where: { paymentStatus: 'refunded' } }),
      db.refundRequest.count(),
      db.dispute.count(),
      db.copyrightClaim.count({ where: { status: 'open' } }),
      db.report.count({ where: { status: 'open' } }),
      db.affiliateLink.count(),
    ])

    const revenueAgg = await db.purchase.aggregate({ _sum: { amount: true, platformFee: true } })
    const platformRevenue = revenueAgg._sum.platformFee || 0
    const grossVolume = revenueAgg._sum.amount || 0

    return jsonResponse({
      counts: {
        products: productCount,
        approved: approvedCount,
        pending: pendingCount,
        sellers: sellerCount,
        buyers: buyerCount,
        purchases: purchaseCount,
        paid: paidCount,
        refunded: refundedCount,
        refundRequests: refundRequestCount,
        disputes: disputeCount,
        copyrightClaims: copyrightCount,
        reports: reportCount,
        affiliateLinks: affiliateLinkCount,
      },
      revenue: {
        grossVolume,
        platformRevenue,
      },
    })
  } catch (e) {
    return errorResponse(e)
  }
}
