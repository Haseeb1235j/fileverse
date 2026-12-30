// FileVerse — sample data for a new database.
//
// Usage: npm run db:seed
//
// Safe to run more than once: it only adds what is missing and deletes nothing.
// Everything it creates is labelled as sample data. No ratings or sales figures
// are made up: the sample purchases go through the app's own purchase code, and
// the seller's totals come from those.
//
// On a hosted database it needs STORAGE_MODE=supabase, and it creates an admin
// only if you choose the login yourself with ADMIN_EMAIL and ADMIN_PASSWORD.

import { db } from '../src/lib/db'
import { CATEGORIES } from '../src/lib/categories'
import { isLocalDatabaseUrl } from '../src/lib/databaseConfig'
import { DEMO_ACCOUNTS, DEMO_STORE_SLUG } from '../src/lib/demoAccounts'
import { finalizePurchase } from '../src/lib/finalizePurchase'
import { hashPassword, verifyPassword } from '../src/lib/password'
import {
  getStorageMode, isPaidFileAvailable, isStorageConfigured, sellerUploadFolder, uploadPaidProductFile,
} from '../src/lib/storageService'

interface SampleProduct {
  slug: string
  title: string
  shortDescription: string
  category: string
  productType: string
  price: number
  isFeatured: boolean
  tags: string[]
  coverGradient: string
  fileName: string
  fileContent: string
}

const SAMPLE_NOTE = 'This is sample data that shows how a FileVerse listing works. It is not a real product.'

const PRODUCTS: SampleProduct[] = [
  {
    slug: 'sample-resume-template',
    title: '[Sample] Plain Text Resume Template',
    shortDescription: 'Sample listing: a one-page resume outline in Markdown.',
    category: 'resume_templates',
    productType: 'template',
    price: 199,
    isFeatured: true,
    tags: ['sample', 'resume', 'template'],
    coverGradient: 'linear-gradient(135deg,#7c3aed 0%,#4f46e5 100%)',
    fileName: 'resume-template.md',
    fileContent: '# Your Name\n\nCity | email | portfolio\n\n## Summary\n\n## Experience\n\n### Role, Company (dates)\n\n- What you did and the result\n\n## Projects\n\n## Skills\n\n## Education\n',
  },
  {
    slug: 'sample-code-review-prompts',
    title: '[Sample] Code Review Prompt Pack',
    shortDescription: 'Sample listing: three short prompts for reviewing code.',
    category: 'ai_prompts',
    productType: 'prompt-pack',
    price: 299,
    isFeatured: true,
    tags: ['sample', 'prompts', 'code-review'],
    coverGradient: 'linear-gradient(135deg,#db2777 0%,#9333ea 100%)',
    fileName: 'code-review-prompts.md',
    fileContent: '# Code review prompts\n\n1. Review this diff for bugs. List each one with the input that triggers it.\n2. Which cases in this function have no test? Suggest the smallest test for each.\n3. Explain this module to a new contributor in five sentences.\n',
  },
  {
    slug: 'sample-study-planner',
    title: '[Sample] Weekly Study Planner',
    shortDescription: 'Sample listing: a weekly study plan as a CSV spreadsheet.',
    category: 'study_notes',
    productType: 'template',
    price: 149,
    isFeatured: true,
    tags: ['sample', 'study', 'planner'],
    coverGradient: 'linear-gradient(135deg,#0ea5e9 0%,#22d3ee 100%)',
    fileName: 'weekly-study-planner.csv',
    fileContent: 'Day,Subject,Topic,Planned minutes,Done\nMonday,,,,\nTuesday,,,,\nWednesday,,,,\nThursday,,,,\nFriday,,,,\nSaturday,,,,\nSunday,,,,\n',
  },
  {
    slug: 'sample-launch-checklist',
    title: '[Sample] Product Launch Checklist',
    shortDescription: 'Sample listing: a short checklist for a first digital product.',
    category: 'business_documents',
    productType: 'digital',
    price: 249,
    isFeatured: true,
    tags: ['sample', 'launch', 'checklist'],
    coverGradient: 'linear-gradient(135deg,#16a34a 0%,#0891b2 100%)',
    fileName: 'launch-checklist.md',
    fileContent: '# Launch checklist\n\n- [ ] Describe who the product is for\n- [ ] Test the download on another device\n- [ ] Write the refund policy\n- [ ] Ask two people to try it before launch\n',
  },
  {
    slug: 'sample-free-readme-starter',
    title: '[Sample] Free README Starter',
    shortDescription: 'Sample listing: a free product with a README outline.',
    category: 'code_templates',
    productType: 'template',
    price: 0,
    isFeatured: false,
    tags: ['sample', 'readme', 'free'],
    coverGradient: 'linear-gradient(135deg,#f59e0b 0%,#dc2626 100%)',
    fileName: 'README-starter.md',
    fileContent: '# Project name\n\nOne sentence about what it does.\n\n## Setup\n\n## Usage\n\n## Contributing\n\n## Licence\n',
  },
]

const SAMPLE_PURCHASES = ['sample-resume-template', 'sample-study-planner']

async function seedCategories() {
  for (const { id, name, description, icon } of CATEGORIES) {
    await db.category.upsert({ where: { id }, update: { name, description, icon }, create: { id, name, description, icon } })
  }
}

async function ensureProfile(
  account: { email: string; password: string },
  details: { fullName: string; username: string; role: 'buyer' | 'seller' | 'admin' },
) {
  const email = account.email.trim().toLowerCase()
  const existing = await db.profile.findUnique({ where: { email } })
  return existing ?? db.profile.create({ data: { email, password: hashPassword(account.password), ...details } })
}

async function seedAdmin(isLocal: boolean) {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env
  if (ADMIN_EMAIL && ADMIN_PASSWORD) {
    if (!isLocal && ADMIN_PASSWORD.length < 12) throw new Error('ADMIN_PASSWORD must be at least 12 characters.')
    const admin = await ensureProfile(
      { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
      { fullName: 'FileVerse Admin', username: `admin-${Date.now().toString(36)}`, role: 'admin' },
    )
    if (admin.role !== 'admin') throw new Error('ADMIN_EMAIL already belongs to an account that is not an admin.')
    return `admin ready: ${admin.email}`
  }
  if (!isLocal) return 'no admin created (set ADMIN_EMAIL and ADMIN_PASSWORD to add one)'
  await ensureProfile(DEMO_ACCOUNTS.admin, { fullName: 'Sample Admin', username: 'sample-admin', role: 'admin' })
  return `admin ready: ${DEMO_ACCOUNTS.admin.email}`
}

async function seedSeller() {
  const user = await ensureProfile(DEMO_ACCOUNTS.seller, { fullName: 'Sample Seller', username: 'sample-seller', role: 'seller' })
  const existing = await db.sellerProfile.findUnique({ where: { userId: user.id } })
  if (existing) return existing
  return db.sellerProfile.create({
    data: {
      userId: user.id,
      storeName: 'FileVerse Sample Store',
      storeSlug: DEMO_STORE_SLUG,
      storeDescription: 'Sample products that show how FileVerse works. Nothing here is a real product.',
      contactEmail: user.email,
      bannerGradient: 'linear-gradient(135deg,#6d28d9 0%,#0891b2 100%)',
      storefront: { create: { announcement: 'Sample store: purchases here are for trying out FileVerse.' } },
      trustScore: { create: {} },
    },
  })
}

async function seedProduct(sellerId: string, p: SampleProduct) {
  const { slug, fileName, fileContent, ...listing } = p
  const product = await db.product.upsert({
    where: { slug },
    update: {},
    create: {
      ...listing,
      slug,
      sellerId,
      description: `${p.shortDescription}\n\n${SAMPLE_NOTE} The download is a small real file, so you can try the whole flow.`,
      categoryId: p.category,
      isFree: p.price === 0,
      tags: JSON.stringify(p.tags),
      coverImageUrl: p.coverGradient,
      status: 'approved',
    },
    include: { files: { where: { isPreview: false } } },
  })

  const current = product.files[0]
  if (current && (await isPaidFileAvailable(current.filePath))) return

  const file = await uploadPaidProductFile(Buffer.from(fileContent), fileName, 'text/plain', sellerUploadFolder(product.sellerId, slug))
  const fileData = { fileName, filePath: file.path, fileSize: file.fileSize, mimeType: file.mimeType, storageBucket: file.bucket }
  if (current) await db.productFile.update({ where: { id: current.id }, data: fileData })
  else await db.productFile.create({ data: { ...fileData, productId: product.id, sellerId: product.sellerId } })
  await db.product.update({
    where: { id: product.id },
    data: { paidFileName: fileName, paidFilePath: file.path, paidFileSize: file.fileSize, paidFileType: file.mimeType },
  })
}

async function seedPurchases() {
  const buyer = await ensureProfile(DEMO_ACCOUNTS.buyer, { fullName: 'Sample Buyer', username: 'sample-buyer', role: 'buyer' })
  for (const slug of SAMPLE_PURCHASES) {
    const product = await db.product.findUniqueOrThrow({ where: { slug }, include: { seller: true } })
    // Skip anything bought before, including refunded purchases.
    if (await db.purchase.findFirst({ where: { buyerId: buyer.id, productId: product.id } })) continue
    await finalizePurchase({
      buyerId: buyer.id,
      productId: product.id,
      sellerId: product.sellerId,
      amount: product.price,
      currency: product.currency,
      platformFeePercent: product.seller.platformFeePercent,
      provider: 'demo',
      paymentReference: 'sample-data',
    })
  }
}

async function warnAboutPublicAdminPassword() {
  const admin = await db.profile.findUnique({ where: { email: DEMO_ACCOUNTS.admin.email } })
  if (admin && verifyPassword(DEMO_ACCOUNTS.admin.password, admin.password)) {
    console.warn(`\nWARNING: ${admin.email} exists in this hosted database with the password published in this repository.`)
    console.warn('Anyone can sign in as admin. Delete that account or change its password now.')
  }
}

export async function seed() {
  const isLocal = isLocalDatabaseUrl(process.env.DATABASE_URL)
  if (!isLocal && (getStorageMode() !== 'supabase' || !isStorageConfigured())) {
    throw new Error(
      'This is a hosted database, so the sample files must be uploaded to hosted storage too. '
      + 'Set STORAGE_MODE=supabase, SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, then run the seed again.',
    )
  }

  await seedCategories()
  const adminMessage = await seedAdmin(isLocal)
  const seller = await seedSeller()
  for (const product of PRODUCTS) await seedProduct(seller.id, product)
  await seedPurchases()

  console.log(`Sample data ready: ${PRODUCTS.length} products, ${SAMPLE_PURCHASES.length} purchases, ${adminMessage}.`)
  if (!isLocal) await warnAboutPublicAdminPassword()
}

// Run only as a script, not when the tests import seed().
if (process.argv[1]?.replace(/\\/g, '/').endsWith('prisma/seed.ts')) {
  seed()
    .catch((e) => {
      console.error(e instanceof Error ? e.message : e)
      process.exitCode = 1
    })
    .finally(() => db.$disconnect())
}
