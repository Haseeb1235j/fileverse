import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { getCurrentUser } from '@/lib/auth'
import { generateReceiptNumber } from '@/lib/finance'
import { generateLicenseKey } from '@/lib/license'
import { trackEvent, AnalyticsEvents } from '@/lib/analytics'
import { isPaidFileAvailable } from '@/lib/storageService'
import { getPaymentMode } from '@/lib/payments'

export const runtime = 'nodejs'

// List buyer's purchases
export async function GET() {
  try {
    const { profile } = await getCurrentUser()
    if (!profile) return jsonResponse({ purchases: [] })
    const purchases = await db.purchase.findMany({
      where: { buyerId: profile.id },
      include: {
        product: { include: { seller: { select: { storeName: true, storeSlug: true } } } },
        receipt: true,
        licenseKey: true,
        refundRequest: true,
      },
      orderBy: { createdAt: 'desc' },
    })
    return jsonResponse({ purchases })
  } catch (e) {
    return errorResponse(e)
  }
}

// Mock checkout — creates a paid purchase directly.
// In production this is replaced by Stripe webhook purchase creation.
export async function POST(req: NextRequest) {
  try {
    const { profile } = await getCurrentUser()
    if (!profile) throw new FriendlyError('UNAUTHORIZED', 'Please sign in to purchase.', 401)

    const body = await req.json().catch(() => ({}))
    const productId = String(body.productId || '')
    const affiliateCode = body.affiliateCode ? String(body.affiliateCode) : null
    if (!productId) throw new FriendlyError('MISSING_PRODUCT', 'productId required.', 400)

    const product = await db.product.findUnique({
      where: { id: productId },
      include: { seller: true, files: true },
    })
    if (!product) throw new FriendlyError('NOT_FOUND', 'Product not found.', 404)
    if (product.status !== 'approved') throw new FriendlyError('NOT_AVAILABLE', 'This product is not available for purchase.', 400)

    // With real payments on, only a verified payment webhook may unlock a paid product.
    if (product.price > 0 && getPaymentMode() !== 'demo') {
      throw new FriendlyError('PAYMENT_REQUIRED', 'Please complete checkout to buy this product.', 402)
    }

    if (product.seller.userId === profile.id) {
      throw new FriendlyError('OWN_PRODUCT', 'You cannot buy your own product.', 400)
    }

    // check duplicate
    const existing = await db.purchase.findFirst({
      where: { buyerId: profile.id, productId, paymentStatus: 'paid' },
    })
    if (existing) throw new FriendlyError('ALREADY_OWNED', 'You already own this product.', 409)

    const paidFile = product.files.find((f) => !f.isPreview)
    if (!paidFile || !(await isPaidFileAvailable(paidFile.filePath))) {
      throw new FriendlyError('NO_FILE', 'This product does not have a downloadable file yet.', 400)
    }

    await trackEvent({ event: AnalyticsEvents.CHECKOUT_START, userId: profile.id, entityType: 'product', entityId: productId })

    const amount = product.price
    const platformFee = +(amount * (product.seller.platformFeePercent / 100)).toFixed(2)
    const sellerEarning = +(amount - platformFee).toFixed(2)

    // demo-mode purchase (would be webhook in production)
    const purchase = await db.purchase.create({
      data: {
        buyerId: profile.id,
        productId,
        sellerId: product.sellerId,
        amount,
        currency: product.currency,
        platformFee,
        sellerEarning,
        paymentStatus: 'paid',
        paymentProvider: 'demo',
        receiptId: generateReceiptNumber(),
        paymentReference: `demo_${Date.now()}`,
        affiliateCode,
      },
    })

    await db.receipt.create({
      data: {
        purchaseId: purchase.id,
        receiptNo: purchase.receiptId || generateReceiptNumber(),
        buyerName: profile.fullName || profile.email,
        sellerName: product.seller.storeName,
        productName: product.title,
        amount,
        currency: product.currency,
        platformFee,
        sellerEarning,
      },
    })
    await db.licenseKey.create({
      data: {
        purchaseId: purchase.id,
        key: generateLicenseKey(),
        productId,
        buyerId: profile.id,
        licenseType: product.licenseType,
      },
    })
    await db.sellerEarning.create({
      data: {
        sellerId: product.sellerId,
        purchaseId: purchase.id,
        grossAmount: amount,
        platformFee,
        netAmount: sellerEarning,
        status: 'available',
      },
    })

    // affiliate conversion
    if (affiliateCode) {
      const link = await db.affiliateLink.findUnique({ where: { code: affiliateCode } })
      if (link && link.productId === productId && link.status === 'active') {
        const commission = +(sellerEarning * (link.commissionPercent / 100)).toFixed(2)
        await db.affiliateConversion.create({
          data: {
            affiliateLinkId: link.id,
            purchaseId: purchase.id,
            amount,
            commission,
            status: 'pending',
          },
        })
        await db.affiliateCommission.create({
          data: { affiliateLinkId: link.id, amount: commission, status: 'pending' },
        })
        await trackEvent({ event: AnalyticsEvents.AFFILIATE_CONVERSION, userId: profile.id, entityType: 'affiliate_link', entityId: link.id, metadata: { commission } })
      }
    }

    // bump sales count
    await db.product.update({
      where: { id: productId },
      data: { salesCount: { increment: 1 } },
    })
    await db.sellerProfile.update({
      where: { id: product.sellerId },
      data: { totalSales: { increment: 1 }, totalEarnings: { increment: sellerEarning } },
    })

    await trackEvent({ event: AnalyticsEvents.PURCHASE_SUCCESS, userId: profile.id, entityType: 'purchase', entityId: purchase.id })

    return jsonResponse({
      purchase,
      message: 'Purchase complete (demo mode). In production, this would be finalized by the Stripe webhook.',
    })
  } catch (e) {
    return errorResponse(e)
  }
}
