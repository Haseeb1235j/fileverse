import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { getCurrentUser } from '@/lib/auth'

export const runtime = 'nodejs'

// Seed demo products for the current seller (or the main Haseeb Digital Labs seller if admin calls it).
// Any signed-in seller can seed products into their OWN store.
export async function POST(_req: NextRequest) {
  try {
    const { profile, seller: currentSeller } = await getCurrentUser()
    if (!profile) throw new FriendlyError('UNAUTHORIZED', 'Please sign in.', 401)

    // Use the current seller's profile, OR if admin, the main Haseeb seller
    let seller = currentSeller
    if (!seller) {
      // Try to find the main Haseeb Digital Labs seller (for admins seeding the demo store)
      seller = await db.sellerProfile.findFirst({
        where: { storeSlug: 'haseeb-digital-labs' },
      })
    }
    if (!seller) {
      throw new FriendlyError('SELLER_NOT_FOUND', 'No seller profile found. Become a seller first.', 404)
    }

    const seeds = [
      {
        title: 'AI Resume Builder Template Pack',
        slug: 'ai-resume-builder-template-pack',
        shortDescription: 'ATS-friendly resume templates with AI prompts to write bullet points that get interviews.',
        description:
          'A complete resume pack built for 2026 job seekers. Includes 8 ATS-friendly templates (DOCX + Google Docs), 40 AI prompts for writing impact-driven bullet points, a keyword optimizer sheet, and a step-by-step guide on tailoring your resume for any role in under 10 minutes. Designed for students, career switchers, and senior professionals.',
        category: 'resume_templates',
        productType: 'template',
        price: 199,
        isFeatured: true,
        tags: ['resume', 'ats', 'ai', 'job-search', 'templates'],
        coverGradient: 'linear-gradient(135deg,#7c3aed 0%,#4f46e5 100%)',
        previewSnippet: '8 templates · 40 prompts · ATS-tested',
      },
      {
        title: 'JobPilot AI Starter Kit',
        slug: 'jobpilot-ai-starter-kit',
        shortDescription: 'A full job-search operating system: tracker, cover-letter AI, and 30-day action plan.',
        description:
          'JobPilot AI is a complete job-search operating system. You get a Notion-based application tracker, 25 cover-letter AI prompts, an interview prep checklist, a 30-day action plan, and a salary negotiation script pack. Built by a recruiter for serious job seekers.',
        category: 'business_documents',
        productType: 'bundle',
        price: 299,
        isFeatured: true,
        tags: ['job-search', 'notion', 'career', 'ai', 'kit'],
        coverGradient: 'linear-gradient(135deg,#0891b2 0%,#0e7490 100%)',
        previewSnippet: 'Notion tracker · 25 prompts · 30-day plan',
      },
      {
        title: 'AI App Builder Prompt Pack',
        slug: 'ai-app-builder-prompt-pack',
        shortDescription: '100+ battle-tested prompts to spec, architect, and ship apps with AI coding agents.',
        description:
          'A curated pack of 100+ prompts for shipping real apps with AI coding agents. Covers spec writing, architecture, scaffolding, debugging, refactoring, testing, and deployment. Each prompt includes variables, expected output, and tips. Works with Cursor, Claude Code, Copilot, and any LLM.',
        category: 'ai_prompts',
        productType: 'prompt-pack',
        price: 499,
        isFeatured: true,
        tags: ['ai', 'prompts', 'coding', 'cursor', 'agents'],
        coverGradient: 'linear-gradient(135deg,#db2777 0%,#9333ea 100%)',
        previewSnippet: '100+ prompts · 8 stages · Cursor-ready',
      },
      {
        title: 'FileVerse Seller Launch Kit',
        slug: 'fileverse-seller-launch-kit',
        shortDescription: 'Everything you need to launch your first digital product in a weekend.',
        description:
          'A practical kit for first-time digital product sellers. Includes a product idea validator, a pricing calculator, a sales page template, a launch checklist, 20 marketing hooks, and a 7-day launch plan. Built specifically for the FileVerse marketplace.',
        category: 'business_documents',
        productType: 'bundle',
        price: 399,
        tags: ['seller', 'launch', 'marketing', 'checklist'],
        coverGradient: 'linear-gradient(135deg,#16a34a 0%,#0891b2 100%)',
        previewSnippet: 'Validator · Pricing · Launch plan',
      },
      {
        title: 'MarketPilot Crypto Trading Journal',
        slug: 'marketpilot-crypto-trading-journal',
        shortDescription: 'A Notion-based trading journal with built-in edge analytics and risk rules.',
        description:
          'A serious trading journal for crypto traders. Notion template includes entry/exit logs, edge analytics by setup type, automatic risk-of-ruin calculator, weekly review template, and a psychology tracker. Backed by 3 years of iteration from a full-time trader.',
        category: 'trading_tools',
        productType: 'notion-template',
        price: 249,
        tags: ['trading', 'crypto', 'notion', 'journal', 'risk'],
        coverGradient: 'linear-gradient(135deg,#f59e0b 0%,#dc2626 100%)',
        previewSnippet: 'Notion · Edge analytics · Risk rules',
      },
      {
        title: 'Student Study Planner Bundle',
        slug: 'student-study-planner-bundle',
        shortDescription: 'A semester planner, exam tracker, and note-taking system for serious students.',
        description:
          'A complete study system for college students. Includes a semester planner, exam prep tracker, spaced-repetition scheduler, Cornell notes template, and a finals week battle plan. Works in Notion, GoodNotes, and printable PDF.',
        category: 'study_notes',
        productType: 'bundle',
        price: 149,
        tags: ['student', 'notion', 'planner', 'study', 'exams'],
        coverGradient: 'linear-gradient(135deg,#0ea5e9 0%,#22d3ee 100%)',
        previewSnippet: 'Semester plan · Spaced repetition · Finals plan',
      },
      {
        title: 'Digital Product Business Starter Pack',
        slug: 'digital-product-business-starter-pack',
        shortDescription: 'A full operating system for building, launching, and growing a digital product business.',
        description:
          'The most complete pack in the FileVerse library. Includes a product-market-fit validator, audience research templates, a 12-week launch roadmap, pricing experiments, email funnel templates, affiliate recruitment kit, and a finance dashboard. Built for founders who want to ship and grow.',
        category: 'business_documents',
        productType: 'bundle',
        price: 599,
        isFeatured: true,
        tags: ['business', 'founders', 'launch', 'finance', 'marketing'],
        coverGradient: 'linear-gradient(135deg,#9333ea 0%,#6d28d9 100%)',
        previewSnippet: 'PMF · 12-week roadmap · Funnels · Finance',
      },
    ]

    let created = 0
    let skipped = 0
    for (const p of seeds) {
      const existing = await db.product.findUnique({ where: { slug: p.slug } })
      if (existing) {
        skipped++
        continue
      }
      const product = await db.product.create({
        data: {
          sellerId: seller.id,
          title: p.title,
          slug: p.slug,
          shortDescription: p.shortDescription,
          description: p.description,
          category: p.category,
          categoryId: p.category,
          productType: p.productType,
          price: p.price,
          isFree: false,
          isFeatured: p.isFeatured ?? false,
          tags: JSON.stringify(p.tags),
          status: 'approved',
          coverImageUrl: p.coverGradient,
          previewUrl: p.previewSnippet,
          ratingAverage: 4 + Math.random(),
          ratingCount: Math.floor(Math.random() * 30) + 5,
          salesCount: Math.floor(Math.random() * 80) + 10,
          secureDownload: true,
          licenseIncluded: true,
        },
      })
      await db.productFile.create({
        data: {
          productId: product.id,
          sellerId: seller.id,
          fileName: `${p.slug}-preview.txt`,
          filePath: `/previews/${p.slug}-preview.txt`,
          mimeType: 'text/plain',
          fileSize: 4 * 1024,
          isPreview: true,
          storageBucket: 'product-previews',
        },
      })
      await db.productFile.create({
        data: {
          productId: product.id,
          sellerId: seller.id,
          fileName: `${p.slug}-full-bundle.zip`,
          filePath: `/product-files/${p.slug}-full-bundle.zip`,
          mimeType: 'application/zip',
          fileSize: (10 + Math.floor(Math.random() * 40)) * 1024 * 1024,
          isPreview: false,
          storageBucket: 'product-files',
        },
      })
      created++
    }

    return jsonResponse({ created, skipped, message: `Seeded ${created} products, skipped ${skipped} existing.` })
  } catch (e) {
    return errorResponse(e)
  }
}
