// FileVerse — auth system repair seeder
// Wipes the Profile table and re-creates the 3 demo accounts with @fileverse.demo emails.
// Also re-creates the main seller (Haseeb Digital Labs) so the storefront still works.

import { db } from '../src/lib/db'
import { hashPassword } from '../src/lib/auth'
import { CATEGORIES } from '../src/lib/categories'
import { generateLicenseKey } from '../src/lib/license'
import { generateReceiptNumber } from '../src/lib/finance'

async function main() {
  console.log('Repairing FileVerse auth — wiping & re-seeding…')

  // Delete in dependency order (children first)
  await db.licenseKey.deleteMany()
  await db.receipt.deleteMany()
  await db.refundRequest.deleteMany()
  await db.dispute.deleteMany()
  await db.sellerEarning.deleteMany()
  await db.payoutLog.deleteMany()
  await db.payout.deleteMany()
  await db.purchase.deleteMany()
  await db.wishlist.deleteMany()
  await db.review.deleteMany()
  await db.copyrightClaim.deleteMany()
  await db.report.deleteMany()
  await db.affiliateClick.deleteMany()
  await db.affiliateConversion.deleteMany()
  await db.affiliateCommission.deleteMany()
  await db.affiliateLink.deleteMany()
  await db.safetyReview.deleteMany()
  await db.riskSignal.deleteMany()
  await db.trustScore.deleteMany()
  await db.duplicateCheck.deleteMany()
  await db.sellerVerification.deleteMany()
  await db.contentPolicyAction.deleteMany()
  await db.productFile.deleteMany()
  await db.product.deleteMany()
  await db.storefront.deleteMany()
  await db.sellerFollower.deleteMany()
  await db.sellerProfile.deleteMany()
  await db.profile.deleteMany()
  await db.moderationLog.deleteMany()
  await db.analyticsEvent.deleteMany()
  await db.exportLog.deleteMany()
  await db.category.deleteMany()
  console.log('✓ Wiped all data')

  // Categories
  for (const c of CATEGORIES) {
    await db.category.create({ data: { id: c.id, name: c.name, description: c.description, icon: c.icon } })
  }
  console.log(`✓ ${CATEGORIES.length} categories`)

  // ---- Demo accounts (with @fileverse.demo emails as requested) ----
  const admin = await db.profile.create({
    data: {
      email: 'admin@fileverse.demo',
      password: hashPassword('admin123'),
      fullName: 'FileVerse Admin',
      username: 'admin',
      role: 'admin',
      country: 'IN',
    },
  })

  const sellerUser = await db.profile.create({
    data: {
      email: 'seller@fileverse.demo',
      password: hashPassword('seller123'),
      fullName: 'Haseeb Rahman',
      username: 'haseeb',
      role: 'seller',
      country: 'IN',
      bio: 'Builder of practical AI-powered digital products for students, creators, and founders.',
    },
  })

  const buyer = await db.profile.create({
    data: {
      email: 'buyer@fileverse.demo',
      password: hashPassword('buyer123'),
      fullName: 'Demo Buyer',
      username: 'demobuyer',
      role: 'buyer',
      country: 'IN',
    },
  })

  // Also create the original seeded seller email as an alias of the same seller
  // (so /store/haseeb-digital-labs keeps working AND existing screenshots still apply)
  const sellerLegacy = await db.profile.create({
    data: {
      email: 'haaseebrahman21@gmail.com',
      password: hashPassword('seller123'),
      fullName: 'Haseeb Rahman',
      username: 'haseeb-legacy',
      role: 'seller',
      country: 'IN',
      bio: 'Builder of practical AI-powered digital products for students, creators, and founders.',
    },
  })

  // ---- Seller profile ----
  const seller = await db.sellerProfile.create({
    data: {
      userId: sellerUser.id,
      storeName: 'Haseeb Digital Labs',
      storeSlug: 'haseeb-digital-labs',
      storeDescription:
        'Practical AI-powered digital products, templates, prompts, and starter kits for students, job seekers, creators, and builders.',
      bio: 'Building tools that actually move the needle for students, job seekers, and founders.',
      country: 'IN',
      contactEmail: 'seller@fileverse.demo',
      sellerStatus: 'active',
      verificationStatus: 'pending',
      rating: 4.7,
      totalSales: 128,
      totalEarnings: 38450,
      platformFeePercent: 15,
      bannerGradient: 'linear-gradient(135deg,#6d28d9 0%,#0891b2 100%)',
      socialLinks: JSON.stringify({ twitter: 'https://twitter.com/', website: 'https://example.com' }),
    },
  })
  await db.storefront.create({
    data: {
      sellerId: seller.id,
      announcement: 'New: AI App Builder Prompt Pack now live — 25% launch discount for the first 50 buyers.',
    },
  })
  await db.trustScore.create({
    data: { sellerId: seller.id, score: 82, refundRate: 0.04, disputeRate: 0.01, reportRate: 0.02 },
  })
  console.log('✓ 3 demo accounts + 1 legacy seller alias')

  // ---- Products ----
  type SeedProduct = {
    title: string; slug: string; shortDescription: string; description: string
    category: string; productType: string; price: number; isFeatured?: boolean
    tags: string[]; coverGradient: string; previewSnippet: string
  }
  const products: SeedProduct[] = [
    {
      title: 'AI Resume Builder Template Pack', slug: 'ai-resume-builder-template-pack',
      shortDescription: 'ATS-friendly resume templates with AI prompts to write bullet points that get interviews.',
      description: 'A complete resume pack built for 2026 job seekers. Includes 8 ATS-friendly templates (DOCX + Google Docs), 40 AI prompts for writing impact-driven bullet points, a keyword optimizer sheet, and a step-by-step guide on tailoring your resume for any role in under 10 minutes. Designed for students, career switchers, and senior professionals.',
      category: 'resume_templates', productType: 'template', price: 199, isFeatured: true,
      tags: ['resume', 'ats', 'ai', 'job-search', 'templates'],
      coverGradient: 'linear-gradient(135deg,#7c3aed 0%,#4f46e5 100%)',
      previewSnippet: '8 templates · 40 prompts · ATS-tested',
    },
    {
      title: 'JobPilot AI Starter Kit', slug: 'jobpilot-ai-starter-kit',
      shortDescription: 'A full job-search operating system: tracker, cover-letter AI, and 30-day action plan.',
      description: 'JobPilot AI is a complete job-search operating system. You get a Notion-based application tracker, 25 cover-letter AI prompts, an interview prep checklist, a 30-day action plan, and a salary negotiation script pack. Built by a recruiter for serious job seekers.',
      category: 'business_documents', productType: 'bundle', price: 299, isFeatured: true,
      tags: ['job-search', 'notion', 'career', 'ai', 'kit'],
      coverGradient: 'linear-gradient(135deg,#0891b2 0%,#0e7490 100%)',
      previewSnippet: 'Notion tracker · 25 prompts · 30-day plan',
    },
    {
      title: 'AI App Builder Prompt Pack', slug: 'ai-app-builder-prompt-pack',
      shortDescription: '100+ battle-tested prompts to spec, architect, and ship apps with AI coding agents.',
      description: 'A curated pack of 100+ prompts for shipping real apps with AI coding agents. Covers spec writing, architecture, scaffolding, debugging, refactoring, testing, and deployment. Each prompt includes variables, expected output, and tips. Works with Cursor, Claude Code, Copilot, and any LLM.',
      category: 'ai_prompts', productType: 'prompt-pack', price: 499, isFeatured: true,
      tags: ['ai', 'prompts', 'coding', 'cursor', 'agents'],
      coverGradient: 'linear-gradient(135deg,#db2777 0%,#9333ea 100%)',
      previewSnippet: '100+ prompts · 8 stages · Cursor-ready',
    },
    {
      title: 'FileVerse Seller Launch Kit', slug: 'fileverse-seller-launch-kit',
      shortDescription: 'Everything you need to launch your first digital product in a weekend.',
      description: 'A practical kit for first-time digital product sellers. Includes a product idea validator, a pricing calculator, a sales page template, a launch checklist, 20 marketing hooks, and a 7-day launch plan. Built specifically for the FileVerse marketplace.',
      category: 'business_documents', productType: 'bundle', price: 399,
      tags: ['seller', 'launch', 'marketing', 'checklist'],
      coverGradient: 'linear-gradient(135deg,#16a34a 0%,#0891b2 100%)',
      previewSnippet: 'Validator · Pricing · Launch plan',
    },
    {
      title: 'MarketPilot Crypto Trading Journal', slug: 'marketpilot-crypto-trading-journal',
      shortDescription: 'A Notion-based trading journal with built-in edge analytics and risk rules.',
      description: 'A serious trading journal for crypto traders. Notion template includes entry/exit logs, edge analytics by setup type, automatic risk-of-ruin calculator, weekly review template, and a psychology tracker. Backed by 3 years of iteration from a full-time trader.',
      category: 'trading_tools', productType: 'notion-template', price: 249,
      tags: ['trading', 'crypto', 'notion', 'journal', 'risk'],
      coverGradient: 'linear-gradient(135deg,#f59e0b 0%,#dc2626 100%)',
      previewSnippet: 'Notion · Edge analytics · Risk rules',
    },
    {
      title: 'Student Study Planner Bundle', slug: 'student-study-planner-bundle',
      shortDescription: 'A semester planner, exam tracker, and note-taking system for serious students.',
      description: 'A complete study system for college students. Includes a semester planner, exam prep tracker, spaced-repetition scheduler, Cornell notes template, and a finals week battle plan. Works in Notion, GoodNotes, and printable PDF.',
      category: 'study_notes', productType: 'bundle', price: 149,
      tags: ['student', 'notion', 'planner', 'study', 'exams'],
      coverGradient: 'linear-gradient(135deg,#0ea5e9 0%,#22d3ee 100%)',
      previewSnippet: 'Semester plan · Spaced repetition · Finals plan',
    },
    {
      title: 'Digital Product Business Starter Pack', slug: 'digital-product-business-starter-pack',
      shortDescription: 'A full operating system for building, launching, and growing a digital product business.',
      description: 'The most complete pack in the FileVerse library. Includes a product-market-fit validator, audience research templates, a 12-week launch roadmap, pricing experiments, email funnel templates, affiliate recruitment kit, and a finance dashboard. Built for founders who want to ship and grow.',
      category: 'business_documents', productType: 'bundle', price: 599, isFeatured: true,
      tags: ['business', 'founders', 'launch', 'finance', 'marketing'],
      coverGradient: 'linear-gradient(135deg,#9333ea 0%,#6d28d9 100%)',
      previewSnippet: 'PMF · 12-week roadmap · Funnels · Finance',
    },
  ]

  for (const p of products) {
    const product = await db.product.create({
      data: {
        sellerId: seller.id,
        title: p.title, slug: p.slug,
        shortDescription: p.shortDescription, description: p.description,
        category: p.category, categoryId: p.category,
        productType: p.productType, price: p.price, isFree: false,
        isFeatured: p.isFeatured ?? false,
        tags: JSON.stringify(p.tags), status: 'approved',
        coverImageUrl: p.coverGradient, previewUrl: p.previewSnippet,
        ratingAverage: 4 + Math.random(), ratingCount: Math.floor(Math.random() * 30) + 5,
        salesCount: Math.floor(Math.random() * 80) + 10,
        secureDownload: true, licenseIncluded: true,
      },
    })
    await db.productFile.create({
      data: {
        productId: product.id, sellerId: seller.id,
        fileName: `${p.slug}-preview.txt`, filePath: `/previews/${p.slug}-preview.txt`,
        mimeType: 'text/plain', fileSize: 4 * 1024, isPreview: true, storageBucket: 'product-previews',
      },
    })
    await db.productFile.create({
      data: {
        productId: product.id, sellerId: seller.id,
        fileName: `${p.slug}-full-bundle.zip`, filePath: `/product-files/${p.slug}-full-bundle.zip`,
        mimeType: 'application/zip', fileSize: (10 + Math.floor(Math.random() * 40)) * 1024 * 1024,
        isPreview: false, storageBucket: 'product-files',
      },
    })
  }
  console.log(`✓ ${products.length} products`)

  // ---- Sample reviews ----
  const reviewSeeds = [
    { slug: 'ai-resume-builder-template-pack', rating: 5, comment: 'Got me 3 interviews in a week. The AI prompts are gold.' },
    { slug: 'ai-resume-builder-template-pack', rating: 4, comment: 'Solid templates, ATS-friendly confirmed.' },
    { slug: 'jobpilot-ai-starter-kit', rating: 5, comment: 'Finally a system that keeps me accountable.' },
    { slug: 'ai-app-builder-prompt-pack', rating: 5, comment: 'These prompts 10x my Cursor workflow.' },
    { slug: 'marketpilot-crypto-trading-journal', rating: 4, comment: 'Edge analytics feature alone is worth 10x.' },
    { slug: 'student-study-planner-bundle', rating: 5, comment: 'Saved my finals week. Highly recommend.' },
  ]
  for (const r of reviewSeeds) {
    const product = await db.product.findUnique({ where: { slug: r.slug } })
    if (!product) continue
    await db.review.create({
      data: { buyerId: buyer.id, productId: product.id, rating: r.rating, comment: r.comment, buyerName: 'Demo Buyer' },
    })
  }

  // ---- Sample purchases for buyer ----
  for (const slug of ['ai-resume-builder-template-pack', 'ai-app-builder-prompt-pack', 'student-study-planner-bundle']) {
    const product = await db.product.findUnique({ where: { slug } })
    if (!product) continue
    const amount = product.price
    const platformFee = +(amount * 0.15).toFixed(2)
    const sellerEarning = +(amount - platformFee).toFixed(2)
    const purchase = await db.purchase.create({
      data: {
        buyerId: buyer.id, productId: product.id, sellerId: product.sellerId,
        amount, currency: product.currency, platformFee, sellerEarning,
        paymentStatus: 'paid', paymentProvider: 'demo',
        receiptId: generateReceiptNumber(), paymentReference: `demo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      },
    })
    await db.receipt.create({
      data: {
        purchaseId: purchase.id, receiptNo: purchase.receiptId || generateReceiptNumber(),
        buyerName: 'Demo Buyer', sellerName: seller.storeName, productName: product.title,
        amount, currency: product.currency, platformFee, sellerEarning,
      },
    })
    await db.licenseKey.create({
      data: { purchaseId: purchase.id, key: generateLicenseKey(), productId: product.id, buyerId: buyer.id, licenseType: product.licenseType },
    })
    await db.sellerEarning.create({
      data: { sellerId: product.sellerId, purchaseId: purchase.id, grossAmount: amount, platformFee, netAmount: sellerEarning, status: 'available' },
    })
  }

  // Wishlist
  const wlProduct = await db.product.findUnique({ where: { slug: 'digital-product-business-starter-pack' } })
  if (wlProduct) await db.wishlist.create({ data: { userId: buyer.id, productId: wlProduct.id } })

  console.log('')
  console.log('=== DEMO ACCOUNTS (now working) ===')
  console.log('  Buyer  : buyer@fileverse.demo  / buyer123')
  console.log('  Seller : seller@fileverse.demo / seller123')
  console.log('  Admin  : admin@fileverse.demo  / admin123')
  console.log('  (Legacy seller also at: haaseebrahman21@gmail.com / seller123)')
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(async () => { await db.$disconnect() })
