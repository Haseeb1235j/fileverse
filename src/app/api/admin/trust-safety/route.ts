import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse } from '@/lib/errors'
import { requireAdmin } from '@/lib/auth'
import { calculateBasicSellerRisk } from '@/lib/safety'
import { attachProductsToClaims } from '@/lib/claims'

export const runtime = 'nodejs'

export async function GET() {
  try {
    await requireAdmin()
    const safetyReviews = await db.safetyReview.findMany({
      include: { product: { select: { title: true, slug: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    })
    const riskSignals = await db.riskSignal.findMany({ orderBy: { createdAt: 'desc' }, take: 200 })
    const copyrightClaims = await attachProductsToClaims(
      await db.copyrightClaim.findMany({
        orderBy: { createdAt: 'desc' },
        take: 200,
      }),
    )
    const duplicateChecks = await db.duplicateCheck.findMany({
      include: { product: { select: { title: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    })
    const trustScores = await db.trustScore.findMany({
      include: { seller: { select: { storeName: true, storeSlug: true } } },
    })
    const policyActions = await db.contentPolicyAction.findMany({
      include: { product: { select: { title: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    })
    const sellers = await db.sellerProfile.findMany({ select: { id: true, storeName: true, storeSlug: true } })
    const sellerRisk = await Promise.all(
      sellers.map(async (s) => {
        const refunds = await db.refundRequest.count({
          where: { purchase: { sellerId: s.id }, status: { in: ['approved', 'processed'] } },
        })
        const disputes = await db.dispute.count({ where: { purchase: { sellerId: s.id } } })
        const reports = await db.report.count({ where: { product: { sellerId: s.id } } })
        const sales = await db.purchase.count({ where: { sellerId: s.id, paymentStatus: 'paid' } })
        return { seller: s, ...calculateBasicSellerRisk({ refunds, disputes, reports, sales }), counts: { refunds, disputes, reports, sales } }
      }),
    )

    return jsonResponse({
      safetyReviews,
      riskSignals,
      copyrightClaims,
      duplicateChecks,
      trustScores,
      policyActions,
      sellerRisk,
    })
  } catch (e) {
    return errorResponse(e)
  }
}
