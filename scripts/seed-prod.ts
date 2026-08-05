// FileVerse — Production Seed Script
// Creates admin + demo seller + optional approved products.
// Only seeds demo products if SEED_DEMO_DATA=true env var is set.
//
// Usage:
//   bun run scripts/seed-prod.ts                    # Admin + seller only
//   SEED_DEMO_DATA=true bun run scripts/seed-prod.ts # Admin + seller + demo products

import { db } from '../src/lib/db'
import { hashPassword } from '../src/lib/auth'
import { CATEGORIES } from '../src/lib/categories'
import { generateLicenseKey } from '../src/lib/license'
import { generateReceiptNumber } from '../src/lib/finance'

const SEED_DEMO_DATA = process.env.SEED_DEMO_DATA === 'true'
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@fileverse.demo'
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123'
const SELLER_EMAIL = process.env.SELLER_EMAIL || 'seller@fileverse.demo'
const SELLER_PASSWORD = process.env.SELLER_PASSWORD || 'seller123'

async function main() {
  console.log('=== FileVerse Production Seed ===')
  console.log(`Seed demo data: ${SEED_DEMO_DATA}`)
  console.log(`Admin email: ${ADMIN_EMAIL}`)
  console.log(`Seller email: ${SELLER_EMAIL}`)
  console.log('')

  // ─── Categories ───
  for (const c of CATEGORIES) {
    await db.category.upsert({
      where: { id: c.id },
      update: { name: c.name, description: c.description, icon: c.icon },
      create: { id: c.id, name: c.name, description: c.description, icon: c.icon },
    })
  }
  console.log(`✓ ${CATEGORIES.length} categories`)

  // ─── Admin ───
  const admin = await db.profile.upsert({
    where: { email: ADMIN_EMAIL },
    update: { role: 'admin' },
    create: {
      email: ADMIN_EMAIL,
      password: hashPassword(ADMIN_PASSWORD),
      fullName: 'FileVerse Admin',
      username: 'admin',
      role: 'admin',
      country: 'IN',
    },
  })
  console.log(`✓ Admin: ${admin.email} (password: ${ADMIN_PASSWORD})`)
  console.log('  ⚠️  CHANGE THIS PASSWORD IMMEDIATELY AFTER FIRST LOGIN')

  // ─── Seller ───
  let sellerUser = await db.profile.findUnique({ where: { email: SELLER_EMAIL } })
  if (!sellerUser) {
    sellerUser = await db.profile.create({
      data: {
        email: SELLER_EMAIL,
        password: hashPassword(SELLER_PASSWORD),
        fullName: 'FileVerse Demo Seller',
        username: 'demo-seller',
        role: 'seller',
        country: 'IN',
        bio: 'Builder of practical AI-powered digital products for students, creators, and founders.',
      },
    })
  }

  let seller = await db.sellerProfile.findUnique({ where: { userId: sellerUser.id } })
  if (!seller) {
    seller = await db.sellerProfile.create({
      data: {
        userId: sellerUser.id,
        storeName: 'FileVerse Demo Store',
        storeSlug: 'fileverse-demo-store',
        storeDescription: 'Practical AI-powered digital products, templates, prompts, and starter kits for students, job seekers, creators, and builders.',
        bio: 'Building tools that actually move the needle for students, job seekers, and founders.',
        country: 'IN',
        contactEmail: SELLER_EMAIL,
        sellerStatus: 'active',
        verificationStatus: 'pending',
        rating: 4.7,
        totalSales: 0,
        totalEarnings: 0,
        platformFeePercent: 15,
        bannerGradient: 'linear-gradient(135deg,#6d28d9 0%,#0891b2 100%)',
      },
    })
    await db.storefront.create({ data: { sellerId: seller.id } })
    await db.trustScore.create({ data: { sellerId: seller.id } })
  }
  console.log(`✓ Seller: ${seller.storeName} (${seller.storeSlug})`)

  // ─── Demo Products (only if SEED_DEMO_DATA=true) ───
  if (SEED_DEMO_DATA) {
    console.log('  Seeding demo products...')

    const products = [
      { title: 'AI Resume Builder Template Pack', slug: 'ai-resume-builder-template-pack', price: 199, category: 'resume_templates', productType: 'template', isFeatured: true, tags: ['resume','ats','ai','job-search','templates'], gradient: 'linear-gradient(135deg,#7c3aed 0%,#4f46e5 100%)', preview: '8 templates · 40 prompts · ATS-tested', desc: 'A complete resume pack built for 2026 job seekers. Includes 8 ATS-friendly templates (DOCX + Google Docs), 40 AI prompts for writing impact-driven bullet points, a keyword optimizer sheet, and a step-by-step guide on tailoring your resume for any role in under 10 minutes. Designed for students, career switchers, and senior professionals.' },
      { title: 'JobPilot AI Starter Kit', slug: 'jobpilot-ai-starter-kit', price: 299, category: 'business_documents', productType: 'bundle', isFeatured: true, tags: ['job-search','notion','career','ai','kit'], gradient: 'linear-gradient(135deg,#0891b2 0%,#0e7490 100%)', preview: 'Notion tracker · 25 prompts · 30-day plan', desc: 'JobPilot AI is a complete job-search operating system. You get a Notion-based application tracker, 25 cover-letter AI prompts, an interview prep checklist, a 30-day action plan, and a salary negotiation script pack. Built by a recruiter for serious job seekers.' },
      { title: 'AI App Builder Prompt Pack', slug: 'ai-app-builder-prompt-pack', price: 499, category: 'ai_prompts', productType: 'prompt-pack', isFeatured: true, tags: ['ai','prompts','coding','cursor','agents'], gradient: 'linear-gradient(135deg,#db2777 0%,#9333ea 100%)', preview: '100+ prompts · 8 stages · Cursor-ready', desc: 'A curated pack of 100+ prompts for shipping real apps with AI coding agents. Covers spec writing, architecture, scaffolding, debugging, refactoring, testing, and deployment. Each prompt includes variables, expected output, and tips. Works with Cursor, Claude Code, Copilot, and any LLM.' },
      { title: 'FileVerse Seller Launch Kit', slug: 'fileverse-seller-launch-kit', price: 399, category: 'business_documents', productType: 'bundle', isFeatured: false, tags: ['seller','launch','marketing','checklist'], gradient: 'linear-gradient(135deg,#16a34a 0%,#0891b2 100%)', preview: 'Validator · Pricing · Launch plan', desc: 'A practical kit for first-time digital product sellers. Includes a product idea validator, a pricing calculator, a sales page template, a launch checklist, 20 marketing hooks, and a 7-day launch plan. Built specifically for the FileVerse marketplace.' },
      { title: 'MarketPilot Crypto Trading Journal', slug: 'marketpilot-crypto-trading-journal', price: 249, category: 'trading_tools', productType: 'notion-template', isFeatured: false, tags: ['trading','crypto','notion','journal','risk'], gradient: 'linear-gradient(135deg,#f59e0b 0%,#dc2626 100%)', preview: 'Notion · Edge analytics · Risk rules', desc: 'A serious trading journal for crypto traders. Notion template includes entry/exit logs, edge analytics by setup type, automatic risk-of-ruin calculator, weekly review template, and a psychology tracker. Backed by 3 years of iteration from a full-time trader.' },
      { title: 'Student Study Planner Bundle', slug: 'student-study-planner-bundle', price: 149, category: 'study_notes', productType: 'bundle', isFeatured: false, tags: ['student','notion','planner','study','exams'], gradient: 'linear-gradient(135deg,#0ea5e9 0%,#22d3ee 100%)', preview: 'Semester plan · Spaced repetition · Finals plan', desc: 'A complete study system for college students. Includes a semester planner, exam prep tracker, spaced-repetition scheduler, Cornell notes template, and a finals week battle plan. Works in Notion, GoodNotes, and printable PDF.' },
      { title: 'Digital Product Business Starter Pack', slug: 'digital-product-business-starter-pack', price: 599, category: 'business_documents', productType: 'bundle', isFeatured: true, tags: ['business','founders','launch','finance','marketing'], gradient: 'linear-gradient(135deg,#9333ea 0%,#6d28d9 100%)', preview: 'PMF · 12-week roadmap · Funnels · Finance', desc: 'The most complete pack in the FileVerse library. Includes a product-market-fit validator, audience research templates, a 12-week launch roadmap, pricing experiments, email funnel templates, affiliate recruitment kit, and a finance dashboard. Built for founders who want to ship and grow.' },
    ]

    let created = 0
    for (const p of products) {
      const existing = await db.product.findUnique({ where: { slug: p.slug } })
      if (existing) continue

      const product = await db.product.create({
        data: {
          sellerId: seller.id,
          title: p.title, slug: p.slug,
          shortDescription: p.preview, description: p.desc,
          category: p.category, categoryId: p.category,
          productType: p.productType, price: p.price,
          isFree: false, isFeatured: p.isFeatured,
          tags: JSON.stringify(p.tags), status: 'approved',
          coverImageUrl: p.gradient, coverGradient: p.gradient,
          previewUrl: p.preview,
          ratingAverage: 4 + Math.random(), ratingCount: Math.floor(Math.random() * 30) + 5,
          salesCount: 0, secureDownload: true, licenseIncluded: true,
          previewType: 'sample_text', previewText: `Sample from ${p.title}...`,
          demoAvailable: true, readmePreview: `# ${p.title}\n\n## Overview\n${p.preview}`,
          paidFileName: `${p.slug}.zip`, paidFilePath: `/product-files/${p.slug}.zip`,
          paidFileSize: (10 + Math.floor(Math.random() * 40)) * 1024 * 1024, paidFileType: 'application/zip',
        },
      })
      await db.productFile.create({ data: { productId: product.id, sellerId: seller.id, fileName: `${p.slug}-preview.txt`, filePath: `/previews/${p.slug}-preview.txt`, mimeType: 'text/plain', fileSize: 4096, isPreview: true, storageBucket: 'product-previews' } })
      await db.productFile.create({ data: { productId: product.id, sellerId: seller.id, fileName: `${p.slug}.zip`, filePath: `/product-files/${p.slug}.zip`, mimeType: 'application/zip', fileSize: (10 + Math.floor(Math.random() * 40)) * 1024 * 1024, isPreview: false, storageBucket: 'product-files' } })
      created++
    }
    console.log(`  ✓ ${created} demo products seeded`)
  } else {
    console.log('  Skipped demo products (SEED_DEMO_DATA not set)')
  }

  console.log('')
  console.log('=== Seed Complete ===')
  console.log(`Admin:   ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`)
  console.log(`Seller:  ${SELLER_EMAIL} / ${SELLER_PASSWORD}`)
  if (SEED_DEMO_DATA) {
    console.log('Buyer:   buyer@fileverse.demo / buyer123')
  }
  console.log('')
  console.log('⚠️  Change all passwords immediately after first login in production.')
}

main().catch((e) => { console.error(e); process.exit(1) }).finally(async () => { await db.$disconnect() })
