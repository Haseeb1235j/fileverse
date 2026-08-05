// FileVerse — shared purchase finalization.
//
// Turns a confirmed payment into the full set of records: Purchase, Receipt,
// LicenseKey, SellerEarning (85/15), sales counters, and affiliate conversion.
// Idempotent — safe to call from webhook retries. Mirrors the proven demo/Stripe
// creation so every provider produces identical records.

import { db } from './db'
import { generateReceiptNumber } from './finance'
import { generateLicenseKey } from './license'
import { calculatePlatformFee, calculateSellerEarning } from './payments'
import { trackEvent, AnalyticsEvents } from './analytics'

export interface FinalizeParams {
  buyerId: string
  productId: string
  sellerId: string
  amount: number
  currency: string
  platformFeePercent: number
  provider: string                    // 'razorpay' | 'stripe' | 'demo'
  paymentReference?: string | null
  razorpayOrderId?: string | null
  razorpayPaymentId?: string | null
  affiliateCode?: string | null
}

export interface FinalizeResult {
  purchaseId: string
  duplicate: boolean
}

export async function finalizePurchase(p: FinalizeParams): Promise<FinalizeResult> {
  // ── Idempotency ──
  // Razorpay retries webhooks; the unique order id (or an existing paid purchase
  // for this buyer+product) means we must never create a second purchase.
  const orClauses: Record<string, unknown>[] = [
    { buyerId: p.buyerId, productId: p.productId, paymentStatus: 'paid' },
  ]
  if (p.razorpayOrderId) orClauses.unshift({ razorpayOrderId: p.razorpayOrderId })
  const existing = await db.purchase.findFirst({ where: { OR: orClauses } })
  if (existing) return { purchaseId: existing.id, duplicate: true }

  // Look up the names for the receipt + the license type for the key.
  const product = await db.product.findUnique({
    where: { id: p.productId },
    include: { seller: { select: { storeName: true } } },
  })
  const buyer = await db.profile.findUnique({ where: { id: p.buyerId } })
  if (!product) throw new Error('finalizePurchase: product not found')

  const platformFee = calculatePlatformFee(p.amount, p.platformFeePercent)
  const sellerEarning = calculateSellerEarning(p.amount, p.platformFeePercent)
  const receiptNo = generateReceiptNumber()

  const purchase = await db.purchase.create({
    data: {
      buyerId: p.buyerId,
      productId: p.productId,
      sellerId: p.sellerId,
      amount: p.amount,
      currency: p.currency,
      platformFee,
      sellerEarning,
      paymentStatus: 'paid',
      paymentProvider: p.provider,
      receiptId: receiptNo,
      paymentReference: p.paymentReference ?? p.razorpayPaymentId ?? null,
      razorpayOrderId: p.razorpayOrderId ?? null,
      razorpayPaymentId: p.razorpayPaymentId ?? null,
      affiliateCode: p.affiliateCode ?? null,
    },
  })

  await db.receipt.create({
    data: {
      purchaseId: purchase.id,
      receiptNo,
      buyerName: buyer?.fullName || buyer?.email || 'Buyer',
      sellerName: product.seller?.storeName || 'Seller',
      productName: product.title,
      amount: p.amount,
      currency: p.currency,
      platformFee,
      sellerEarning,
    },
  })

  await db.licenseKey.create({
    data: {
      purchaseId: purchase.id,
      key: generateLicenseKey(),
      productId: p.productId,
      buyerId: p.buyerId,
      licenseType: product.licenseType,
    },
  })

  await db.sellerEarning.create({
    data: {
      sellerId: p.sellerId,
      purchaseId: purchase.id,
      grossAmount: p.amount,
      platformFee,
      netAmount: sellerEarning,
      status: 'available',
    },
  })

  // Affiliate conversion (if the purchase came via an affiliate link)
  if (p.affiliateCode) {
    const link = await db.affiliateLink.findUnique({ where: { code: p.affiliateCode } })
    if (link && link.productId === p.productId && link.status === 'active') {
      const commission = +(sellerEarning * (link.commissionPercent / 100)).toFixed(2)
      await db.affiliateConversion.create({
        data: { affiliateLinkId: link.id, purchaseId: purchase.id, amount: p.amount, commission, status: 'pending' },
      })
      await db.affiliateCommission.create({
        data: { affiliateLinkId: link.id, amount: commission, status: 'pending' },
      })
    }
  }

  // Bump counters
  await db.product.update({ where: { id: p.productId }, data: { salesCount: { increment: 1 } } })
  await db.sellerProfile.update({
    where: { id: p.sellerId },
    data: { totalSales: { increment: 1 }, totalEarnings: { increment: sellerEarning } },
  })

  await trackEvent({ event: AnalyticsEvents.PURCHASE_SUCCESS, userId: p.buyerId, entityType: 'purchase', entityId: purchase.id, metadata: { provider: p.provider } })

  return { purchaseId: purchase.id, duplicate: false }
}
