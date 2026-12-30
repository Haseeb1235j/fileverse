import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { getCurrentUser, requireSeller } from '@/lib/auth'

export const runtime = 'nodejs'

// Get current seller profile + dashboard stats
export async function GET() {
  try {
    const { profile, seller } = await getCurrentUser()
    if (!profile) return jsonResponse({ error: 'Unauthorized' }, 401)
    if (!seller) return jsonResponse({ seller: null })

    // All five queries are independent — run them in parallel (1 round trip instead of 5)
    const [products, earnings, payoutLogs, affiliateLinks, trustScore] = await Promise.all([
      db.product.findMany({
        where: { sellerId: seller.id },
        orderBy: { createdAt: 'desc' },
        omit: { paidFilePath: false }, // needed to edit a product
      }),
      db.sellerEarning.findMany({
        where: { sellerId: seller.id },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      db.payoutLog.findMany({
        where: { sellerId: seller.id },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      db.affiliateLink.findMany({
        where: { sellerId: seller.id },
        orderBy: { createdAt: 'desc' },
      }),
      db.trustScore.findUnique({ where: { sellerId: seller.id } }),
    ])

    const grossSales = earnings.reduce((s, e) => s + e.grossAmount, 0)
    const platformFees = earnings.reduce((s, e) => s + e.platformFee, 0)
    const netEarnings = earnings.reduce((s, e) => s + e.netAmount, 0)
    const available = earnings.filter((e) => e.status === 'available').reduce((s, e) => s + e.netAmount, 0)
    const pending = earnings.filter((e) => e.status === 'pending').reduce((s, e) => s + e.netAmount, 0)
    const refundedImpact = earnings.filter((e) => e.status === 'reversed').reduce((s, e) => s + e.netAmount, 0)
    const disputedImpact = earnings.filter((e) => e.status === 'disputed').reduce((s, e) => s + e.netAmount, 0)

    return jsonResponse({
      seller,
      profile: { fullName: profile.fullName, email: profile.email, avatarUrl: profile.avatarUrl },
      stats: {
        productCount: products.length,
        approvedCount: products.filter((p) => p.status === 'approved').length,
        pendingCount: products.filter((p) => p.status === 'pending').length,
        draftCount: products.filter((p) => p.status === 'draft').length,
        grossSales,
        platformFees,
        netEarnings,
        available,
        pending,
        refundedImpact,
        disputedImpact,
      },
      products,
      earnings,
      payoutLogs,
      affiliateLinks,
      trustScore,
    })
  } catch (e) {
    return errorResponse(e)
  }
}

// Update seller profile / store branding
export async function PATCH(req: NextRequest) {
  try {
    const { seller } = await requireSeller()
    const body = await req.json().catch(() => ({}))
    const data: Record<string, unknown> = {}
    for (const k of ['storeName', 'storeDescription', 'bio', 'profileImage', 'logoUrl', 'bannerUrl', 'bannerGradient', 'country', 'contactEmail']) {
      if (k in body) data[k] = body[k]
    }
    if (body.socialLinks && typeof body.socialLinks === 'object') {
      data.socialLinks = JSON.stringify(body.socialLinks)
    }
    if (body.storeSlug) {
      const slug = String(body.storeSlug).toLowerCase().replace(/[^a-z0-9-]/g, '-')
      const taken = await db.sellerProfile.findFirst({ where: { storeSlug: slug, NOT: { id: seller.id } } })
      if (taken) throw new FriendlyError('SLUG_TAKEN', 'That store URL is already in use.', 409)
      data.storeSlug = slug
    }
    const updated = await db.sellerProfile.update({ where: { id: seller.id }, data })
    return jsonResponse({ seller: updated })
  } catch (e) {
    return errorResponse(e)
  }
}
