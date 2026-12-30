import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { getCurrentUser, requireSeller } from '@/lib/auth'
import {
  detectDuplicateProduct,
  detectSuspiciousKeywords,
  calculateListingQualityScore,
  isCategoryBanned,
  countExternalLinks,
} from '@/lib/safety'
import { trackEvent, AnalyticsEvents } from '@/lib/analytics'
import { isPathOwnedBySeller } from '@/lib/storageService'
import { resolveCategoryId } from '@/lib/categoryStore'

export const runtime = 'nodejs'

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url)
    const q = (url.searchParams.get('q') || '').trim().toLowerCase()
    const category = url.searchParams.get('category') || ''
    const productType = url.searchParams.get('productType') || ''
    const sort = url.searchParams.get('sort') || 'newest'
    const minPrice = Number(url.searchParams.get('minPrice') || 0)
    const maxPrice = Number(url.searchParams.get('maxPrice') || 0)
    const minRating = Number(url.searchParams.get('minRating') || 0)
    const freeOnly = url.searchParams.get('free') === 'true'
    const verifiedOnly = url.searchParams.get('verified') === 'true'
    const licenseOnly = url.searchParams.get('license') === 'true'
    const secureOnly = url.searchParams.get('secure') === 'true'
    const limit = Math.min(60, Number(url.searchParams.get('limit') || 60))

    const where: Record<string, unknown> = { status: 'approved' }
    if (category) where.category = category
    if (productType) where.productType = productType
    if (freeOnly) where.isFree = true
    if (licenseOnly) where.licenseIncluded = true
    if (secureOnly) where.secureDownload = true
    if (minPrice || maxPrice) {
      where.price = {}
      if (minPrice) (where.price as Record<string, unknown>).gte = minPrice
      if (maxPrice) (where.price as Record<string, unknown>).lte = maxPrice
    }
    if (minRating) where.ratingAverage = { gte: minRating }

    let products = await db.product.findMany({
      where,
      include: { seller: { select: { storeName: true, storeSlug: true, verificationStatus: true } } },
      orderBy:
        sort === 'price_asc'
          ? { price: 'asc' }
          : sort === 'price_desc'
            ? { price: 'desc' }
            : sort === 'popular'
              ? { salesCount: 'desc' }
              : sort === 'trending'
                ? { downloadCount: 'desc' }
                : { createdAt: 'desc' },
      take: limit,
    })

    if (q) {
      products = products.filter((p) => {
        const tags = safeParseTags(p.tags)
        const haystack = [p.title, p.shortDescription || '', p.description || '', p.category || '', p.seller?.storeName || '', ...tags]
          .join(' ')
          .toLowerCase()
        return haystack.includes(q)
      })
    }
    if (verifiedOnly) products = products.filter((p) => p.seller?.verificationStatus === 'verified')

    return jsonResponse({ products, count: products.length })
  } catch (e) {
    return errorResponse(e)
  }
}

// Only an admin can publish. Whatever a seller asks for, a listing is either a
// private draft or waiting for review.
function statusForSave(requested: unknown, current: string | null, isAdmin: boolean): string {
  const wanted = typeof requested === 'string' ? requested : null
  if (isAdmin) {
    const known = ['draft', 'pending', 'approved', 'rejected', 'suspended']
    return wanted && known.includes(wanted) ? wanted : current ?? 'draft'
  }
  if (current === 'suspended') return 'suspended'
  if (current === 'approved') return 'pending' // edited after approval: review again
  if (wanted === null) return current ?? 'draft'
  return wanted === 'draft' ? 'draft' : 'pending'
}

function safeParseTags(s: string | null): string[] {
  if (!s) return []
  try {
    const v = JSON.parse(s)
    return Array.isArray(v) ? v.map(String) : []
  } catch {
    return []
  }
}

// Create product
export async function POST(req: NextRequest) {
  try {
    const { profile, seller } = await requireSeller()
    const body = await req.json().catch(() => ({}))

    const title = String(body.title || '').trim()
    const shortDescription = String(body.shortDescription || '').trim()
    const description = String(body.description || '').trim()
    const category = String(body.category || '').trim()
    const productType = String(body.productType || 'digital').trim()
    const price = Math.max(0, Number(body.price) || 0)
    const isFree = body.isFree === true || price === 0
    const tags = Array.isArray(body.tags) ? body.tags.map(String) : []
    const coverImageUrl = body.coverImageUrl ? String(body.coverImageUrl) : null
    const previewUrl = body.previewUrl ? String(body.previewUrl) : null
    const licenseType = String(body.licenseType || 'personal')
    const commercialUseAllowed = !!body.commercialUseAllowed
    const secureDownload = body.secureDownload !== false
    const licenseIncluded = body.licenseIncluded !== false
    const refundPolicy = body.refundPolicy ? String(body.refundPolicy) : null
    const status = statusForSave(body.status, null, profile.role === 'admin')

    // Product Builder Studio fields
    const previewType = body.previewType ? String(body.previewType) : null
    const previewText = body.previewText ? String(body.previewText) : null
    const previewImages = Array.isArray(body.previewImages) ? body.previewImages.map(String) : []
    const previewFilePath = body.previewFilePath ? String(body.previewFilePath) : null
    const readmePreview = body.readmePreview ? String(body.readmePreview) : null
    const coverGradient = body.coverGradient ? String(body.coverGradient) : null
    const paidFileName = body.paidFileName ? String(body.paidFileName) : null
    const paidFilePath = body.paidFilePath ? String(body.paidFilePath) : null
    const paidFileSize = body.paidFileSize ? Number(body.paidFileSize) : null
    const paidFileType = body.paidFileType ? String(body.paidFileType) : null
    const demoAvailable = body.demoAvailable === true || (previewType !== null && previewType !== 'none')

    if (paidFilePath && !isPathOwnedBySeller(paidFilePath, seller.id)) {
      throw new FriendlyError('INVALID_FILE', 'Please upload the product file again.', 400)
    }
    if (!title) throw new FriendlyError('MISSING_TITLE', 'Title is required.', 400)
    if (title.length < 6) throw new FriendlyError('SHORT_TITLE', 'Title must be at least 6 characters.', 400)
    if (!description) throw new FriendlyError('MISSING_DESCRIPTION', 'Description is required.', 400)
    if (isCategoryBanned(category)) throw new FriendlyError('BANNED_CATEGORY', 'This category is not allowed.', 400)

    const suspicious = detectSuspiciousKeywords({ title, description, tags })
    if (suspicious.length > 0) {
      throw new FriendlyError('SUSPICIOUS_CONTENT', `Flagged keywords: ${suspicious.join(', ')}.`, 400)
    }
    const links = countExternalLinks(description)
    if (links > 5) throw new FriendlyError('TOO_MANY_LINKS', 'Description contains too many external links.', 400)

    const categoryId = await resolveCategoryId(category)

    const existing = await db.product.findMany({ where: { sellerId: seller.id }, select: { title: true } })
    const dup = detectDuplicateProduct({ title }, existing)
    if (dup.isDuplicate) {
      throw new FriendlyError('DUPLICATE_PRODUCT', 'A similar product title already exists in your store.', 409)
    }

    const slugBase = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    let slug = slugBase
    while (await db.product.findUnique({ where: { slug } })) {
      slug = `${slugBase}-${Math.random().toString(36).slice(2, 6)}`
    }

    // Compute listing quality score
    const qualityScore = computeListingQuality({
      title, shortDescription, description, category, coverImageUrl, coverGradient,
      tags, demoAvailable, licenseType, hasPaidFile: !!paidFilePath,
    })

    const product = await db.product.create({
      data: {
        sellerId: seller.id,
        title,
        slug,
        shortDescription,
        description,
        category,
        categoryId,
        productType,
        price: isFree ? 0 : price,
        isFree,
        tags: JSON.stringify(tags),
        coverImageUrl,
        previewUrl,
        status,
        licenseType,
        commercialUseAllowed,
        secureDownload,
        licenseIncluded,
        refundPolicy,
        previewType,
        previewText,
        previewImages: JSON.stringify(previewImages),
        previewFilePath,
        demoAvailable,
        readmePreview,
        coverGradient,
        paidFileName,
        paidFilePath,
        paidFileSize,
        paidFileType,
        listingQualityScore: qualityScore,
      },
    })

    // Record the downloadable file, but only when one was really uploaded
    if (paidFileName && paidFilePath) {
      await db.productFile.create({
        data: {
          productId: product.id,
          sellerId: seller.id,
          fileName: paidFileName,
          filePath: paidFilePath,
          mimeType: paidFileType || 'application/zip',
          fileSize: paidFileSize || null,
          isPreview: false,
          storageBucket: 'product-files',
        },
      })
    }
    // Auto-create a preview file record if preview info is provided
    if (previewType && previewType !== 'none') {
      await db.productFile.create({
        data: {
          productId: product.id,
          sellerId: seller.id,
          fileName: `${slug}-preview.txt`,
          filePath: `/previews/${slug}-preview.txt`,
          mimeType: 'text/plain',
          fileSize: 4096,
          isPreview: true,
          storageBucket: 'product-previews',
        },
      })
    }

    if (qualityScore < 50 && status === 'pending') {
      await db.safetyReview.create({
        data: { productId: product.id, type: 'low_quality', severity: 'low', notes: `Quality score ${qualityScore}/100` },
      })
    }

    if (status === 'pending') {
      await trackEvent({ event: AnalyticsEvents.PRODUCT_SUBMITTED, userId: profile.id, entityType: 'product', entityId: product.id })
    }

    return jsonResponse({ product })
  } catch (e) {
    return errorResponse(e)
  }
}

// Compute listing quality score (0-100)
function computeListingQuality(opts: {
  title?: string
  shortDescription?: string
  description?: string
  category?: string
  coverImageUrl?: string | null
  coverGradient?: string | null
  tags?: string[]
  demoAvailable?: boolean
  licenseType?: string
  hasPaidFile?: boolean
}): number {
  let score = 0
  if ((opts.title || '').length >= 8) score += 15
  if ((opts.shortDescription || '').length >= 30) score += 12
  if ((opts.description || '').length >= 120) score += 18
  if (opts.category) score += 10
  if (opts.coverImageUrl || opts.coverGradient) score += 12
  if ((opts.tags || []).length >= 3) score += 10
  if (opts.demoAvailable) score += 10
  if (opts.licenseType && opts.licenseType !== 'personal') score += 5
  if (opts.hasPaidFile) score += 8
  return Math.min(100, score)
}

// Update product
export async function PATCH(req: NextRequest) {
  try {
    const { profile, seller } = await requireSeller()
    const body = await req.json().catch(() => ({}))
    const id = String(body.id || '')
    if (!id) throw new FriendlyError('MISSING_ID', 'Product id required.', 400)

    const product = await db.product.findUnique({ where: { id }, omit: { paidFilePath: false } })
    if (!product) throw new FriendlyError('NOT_FOUND', 'Product not found.', 404)
    if (product.sellerId !== seller.id && profile.role !== 'admin') {
      throw new FriendlyError('FORBIDDEN', 'Not your product.', 403)
    }

    // Unchanged paths are allowed so products saved before this check still work
    if (body.paidFilePath && body.paidFilePath !== product.paidFilePath
      && !isPathOwnedBySeller(String(body.paidFilePath), product.sellerId)) {
      throw new FriendlyError('INVALID_FILE', 'Please upload the product file again.', 400)
    }

    const data: Record<string, unknown> = {}
    // Standard fields
    for (const k of ['title', 'shortDescription', 'description', 'category', 'productType', 'price', 'licenseType', 'refundPolicy', 'coverImageUrl', 'previewUrl']) {
      if (k in body) data[k] = body[k]
    }
    // Product Builder Studio fields
    for (const k of ['previewType', 'previewText', 'previewFilePath', 'readmePreview', 'coverGradient', 'paidFileName', 'paidFilePath', 'paidFileSize', 'paidFileType']) {
      if (k in body) data[k] = body[k]
    }
    if ('isFree' in body) data.isFree = !!body.isFree
    if ('isFeatured' in body && profile.role === 'admin') data.isFeatured = !!body.isFeatured
    if ('tags' in body) data.tags = JSON.stringify(Array.isArray(body.tags) ? body.tags : [])
    if ('previewImages' in body) data.previewImages = JSON.stringify(Array.isArray(body.previewImages) ? body.previewImages : [])
    if ('demoAvailable' in body) data.demoAvailable = !!body.demoAvailable
    if ('price' in body) data.price = Math.max(0, Number(body.price) || 0)
    if (data.isFree) data.price = 0
    data.status = statusForSave(body.status, product.status, profile.role === 'admin')
    if (typeof data.category === 'string') data.categoryId = await resolveCategoryId(data.category)

    // Recompute listing quality score if relevant fields changed
    const merged = { ...product, ...data } as Record<string, unknown>
    const tagsArr = (() => {
      try { return JSON.parse(String(merged.tags || '[]')) as string[] } catch { return [] }
    })()
    data.listingQualityScore = computeListingQuality({
      title: String(merged.title || ''),
      shortDescription: String(merged.shortDescription || ''),
      description: String(merged.description || ''),
      category: String(merged.category || ''),
      coverImageUrl: merged.coverImageUrl as string | null,
      coverGradient: merged.coverGradient as string | null,
      tags: tagsArr,
      demoAvailable: !!merged.demoAvailable,
      licenseType: String(merged.licenseType || 'personal'),
      hasPaidFile: !!merged.paidFilePath,
    })

    const updated = await db.product.update({ where: { id }, data, omit: { paidFilePath: false } })

    // Keep the downloadable ProductFile record in sync when a paid file is
    // attached during an edit (POST creates it on first save; PATCH must too,
    // otherwise buyers of edited products get NO_FILE on download).
    if (updated.paidFileName && updated.paidFilePath) {
      const existingFile = await db.productFile.findFirst({
        where: { productId: id, isPreview: false },
      })
      const fileData = {
        fileName: updated.paidFileName,
        filePath: updated.paidFilePath,
        mimeType: updated.paidFileType || 'application/zip',
        fileSize: updated.paidFileSize || null,
      }
      if (existingFile) {
        await db.productFile.update({ where: { id: existingFile.id }, data: fileData })
      } else {
        await db.productFile.create({
          data: {
            productId: id,
            sellerId: updated.sellerId,
            ...fileData,
            isPreview: false,
            storageBucket: 'product-files',
          },
        })
      }
    }

    return jsonResponse({ product: updated })
  } catch (e) {
    return errorResponse(e)
  }
}
