// FileVerse — populate seller dashboard with realistic demo numbers
// Generates: purchases, seller earnings, payout logs, reviews, download counts

import { db } from '../src/lib/db'
import { generateLicenseKey } from '../src/lib/license'
import { generateReceiptNumber } from '../src/lib/finance'

const DEMO_BUYERS = [
  'alex.chen@example.com', 'priya.sharma@example.com', 'marco.rossi@example.com',
  'sarah.johnson@example.com', 'liam.murphy@example.com', 'yuki.tanaka@example.com',
  'olivia.brown@example.com', 'noah.williams@example.com', 'emma.davis@example.com',
  'ahmed.hassan@example.com', 'sofia.garcia@example.com', 'lucas.miller@example.com',
  'ava.martinez@example.com', 'ethan.wilson@example.com', 'isabella.lee@example.com',
  'mason.taylor@example.com', 'mia.anderson@example.com', 'logan.thomas@example.com',
  'charlotte.moore@example.com', 'henry.jackson@example.com', 'amelie.dubois@example.com',
  'vikram.patel@example.com', 'chloe.martin@example.com', 'sebastian.lopez@example.com',
]

async function main() {
  console.log('Populating seller dashboard with demo numbers…')

  const seller = await db.sellerProfile.findFirst({ where: { storeSlug: 'haseeb-digital-labs' } })
  if (!seller) { console.log('Seller not found'); return }

  const products = await db.product.findMany({ where: { sellerId: seller.id, status: 'approved' } })
  if (products.length === 0) { console.log('No products found'); return }

  // Clean existing demo-generated data (keep the 3 demo buyer purchases)
  await db.licenseKey.deleteMany({})
  await db.receipt.deleteMany({})
  await db.refundRequest.deleteMany({})
  await db.sellerEarning.deleteMany({})
  await db.payoutLog.deleteMany({})
  await db.payout.deleteMany({})
  // Delete all purchases EXCEPT the demo buyer's 3 (so buyer dashboard still works)
  const demoBuyer = await db.profile.findUnique({ where: { email: 'buyer@fileverse.demo' } })
  if (demoBuyer) {
    await db.purchase.deleteMany({ where: { NOT: { buyerId: demoBuyer.id } } })
  } else {
    await db.purchase.deleteMany({})
  }
  // Delete reviews except the demo buyer's
  if (demoBuyer) {
    await db.review.deleteMany({ where: { NOT: { buyerId: demoBuyer.id } } })
  }

  // ─── Generate demo buyer profiles (just email + password, no sessions) ───
  const buyerProfiles: Awaited<ReturnType<typeof db.profile.create>>[] = []
  for (const email of DEMO_BUYERS) {
    const existing = await db.profile.findUnique({ where: { email } })
    if (existing) {
      buyerProfiles.push(existing)
    } else {
      const p = await db.profile.create({
        data: {
          email,
          password: '$demo$' + Math.random().toString(36).slice(2), // not real auth
          fullName: email.split('@')[0].split('.').map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(' '),
          username: email.split('@')[0].replace(/\./g, '-'),
          role: 'buyer',
          country: ['IN', 'US', 'GB', 'AU', 'CA', 'DE'][Math.floor(Math.random() * 6)],
        },
      })
      buyerProfiles.push(p)
    }
  }
  console.log(`✓ ${buyerProfiles.length} demo buyer profiles`)

  // ─── Generate purchases matching each product's salesCount ───
  // We already have some sales from the demo buyer; generate the rest from demo buyers
  let totalGenerated = 0
  let grossSales = 0
  let platformFees = 0
  let netEarnings = 0

  for (const product of products) {
    // Generate ~20-40 purchases per product (capped for performance)
    const targetSales = Math.min(40, Math.max(15, Math.floor(product.salesCount / 2)))
    for (let i = 0; i < targetSales; i++) {
      const buyer = buyerProfiles[Math.floor(Math.random() * buyerProfiles.length)]
      // Skip if buyer already owns this product
      const existing = await db.purchase.findFirst({ where: { buyerId: buyer.id, productId: product.id } })
      if (existing) continue

      const amount = product.price
      const platformFee = +(amount * (seller.platformFeePercent / 100)).toFixed(2)
      const sellerEarning = +(amount - platformFee).toFixed(2)
      // Random date in the last 90 days
      const daysAgo = Math.floor(Math.random() * 90)
      const createdAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000)

      const purchase = await db.purchase.create({
        data: {
          buyerId: buyer.id,
          productId: product.id,
          sellerId: seller.id,
          amount,
          currency: product.currency,
          platformFee,
          sellerEarning,
          paymentStatus: 'paid',
          paymentProvider: 'demo',
          receiptId: generateReceiptNumber(),
          paymentReference: `demo_${createdAt.getTime()}_${Math.random().toString(36).slice(2, 6)}`,
          createdAt,
        },
      })

      // Create receipt
      await db.receipt.create({
        data: {
          purchaseId: purchase.id,
          receiptNo: purchase.receiptId || generateReceiptNumber(),
          buyerName: buyer.fullName || buyer.email,
          sellerName: seller.storeName,
          productName: product.title,
          amount,
          currency: product.currency,
          platformFee,
          sellerEarning,
        },
      })

      // Create license key
      await db.licenseKey.create({
        data: {
          purchaseId: purchase.id,
          key: generateLicenseKey(),
          productId: product.id,
          buyerId: buyer.id,
          licenseType: product.licenseType,
        },
      })

      // Create seller earning — some marked as 'paid' (older), some 'available' (recent)
      const earningStatus = daysAgo > 30 ? 'paid' : 'available'
      await db.sellerEarning.create({
        data: {
          sellerId: seller.id,
          purchaseId: purchase.id,
          grossAmount: amount,
          platformFee,
          netAmount: sellerEarning,
          status: earningStatus,
          createdAt,
        },
      })

      grossSales += amount
      platformFees += platformFee
      netEarnings += sellerEarning
      totalGenerated++
    }
  }
  console.log(`✓ Generated ${totalGenerated} purchases`)
  console.log(`  Gross sales: ₹${grossSales.toFixed(2)}`)
  console.log(`  Platform fees: ₹${platformFees.toFixed(2)}`)
  console.log(`  Net earnings: ₹${netEarnings.toFixed(2)}`)

  // ─── Generate payout logs (monthly payouts for the last 3 months) ───
  const payoutAmounts = [8500, 12300, 9200]
  for (let i = 0; i < payoutAmounts.length; i++) {
    const daysAgo = (3 - i) * 30
    const createdAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000)
    await db.payoutLog.create({
      data: {
        sellerId: seller.id,
        amount: payoutAmounts[i],
        status: 'paid',
        reference: `demo_payout_${createdAt.getTime()}`,
        note: `Monthly payout — ${createdAt.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}`,
        createdAt,
      },
    })
    await db.payout.create({
      data: {
        sellerId: seller.id,
        amount: payoutAmounts[i],
        status: 'paid',
        stripeTransferId: `tr_demo_${createdAt.getTime()}`,
      },
    })
  }
  console.log(`✓ 3 payout logs`)

  // ─── Generate reviews for products ───
  const reviewTemplates = [
    { rating: 5, comment: 'Absolutely worth every rupee. Exceeded my expectations.' },
    { rating: 5, comment: 'Premium quality. Used it the same day I bought it.' },
    { rating: 4, comment: 'Really useful, just wish there were more examples.' },
    { rating: 5, comment: 'Best purchase I have made this year. Highly recommend.' },
    { rating: 5, comment: 'Clear, well-organized, and immediately actionable.' },
    { rating: 4, comment: 'Solid product. Took me from confused to confident.' },
    { rating: 5, comment: 'The ROI is insane. Made my money back in a week.' },
    { rating: 4, comment: 'Great value for the price. Would buy again.' },
    { rating: 5, comment: 'This is what I needed months ago. Thank you!' },
    { rating: 3, comment: 'Decent but could use an update for 2026.' },
    { rating: 5, comment: 'Professional, polished, and practical. 10/10.' },
    { rating: 5, comment: 'I was skeptical but this genuinely delivered.' },
  ]

  let reviewCount = 0
  for (const product of products) {
    // 3-6 reviews per product
    const numReviews = 3 + Math.floor(Math.random() * 4)
    for (let i = 0; i < numReviews; i++) {
      const buyer = buyerProfiles[Math.floor(Math.random() * buyerProfiles.length)]
      const template = reviewTemplates[Math.floor(Math.random() * reviewTemplates.length)]
      const daysAgo = Math.floor(Math.random() * 60)
      const createdAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000)

      // Skip if this buyer already reviewed this product
      const existing = await db.review.findFirst({ where: { buyerId: buyer.id, productId: product.id } })
      if (existing) continue

      await db.review.create({
        data: {
          buyerId: buyer.id,
          productId: product.id,
          rating: template.rating,
          comment: template.comment,
          buyerName: buyer.fullName || buyer.email.split('@')[0],
          createdAt,
        },
      })
      reviewCount++
    }
  }
  console.log(`✓ ${reviewCount} reviews`)

  // ─── Update download counts to be realistic ───
  for (const product of products) {
    const dlCount = Math.floor(product.salesCount * (1 + Math.random() * 0.5))
    await db.product.update({ where: { id: product.id }, data: { downloadCount: dlCount } })
  }
  console.log(`✓ Updated download counts`)

  // ─── Update seller profile totals to match generated data ───
  await db.sellerProfile.update({
    where: { id: seller.id },
    data: {
      totalSales: totalGenerated + 3, // +3 for demo buyer purchases
      totalEarnings: netEarnings,
      rating: 4.7,
    },
  })
  console.log(`✓ Updated seller profile totals`)

  // ─── Update product rating averages based on new reviews ───
  for (const product of products) {
    const reviews = await db.review.findMany({ where: { productId: product.id }, select: { rating: true } })
    if (reviews.length > 0) {
      const avg = reviews.reduce((s, r) => s + r.rating, 0) / reviews.length
      await db.product.update({
        where: { id: product.id },
        data: {
          ratingAverage: Math.round(avg * 10) / 10,
          ratingCount: reviews.length,
        },
      })
    }
  }
  console.log(`✓ Updated product ratings`)

  console.log('\n=== DEMO NUMBERS SUMMARY ===')
  console.log(`  Total purchases: ${totalGenerated + 3}`)
  console.log(`  Gross sales: ₹${grossSales.toFixed(2)}`)
  console.log(`  Net earnings: ₹${netEarnings.toFixed(2)}`)
  console.log(`  Payouts: 3 (₹${payoutAmounts.reduce((s, a) => s + a, 0)})`)
  console.log(`  Reviews: ${reviewCount}`)
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(async () => { await db.$disconnect() })
