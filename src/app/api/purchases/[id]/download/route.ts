import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { getCurrentUser } from '@/lib/auth'
import { trackEvent, AnalyticsEvents } from '@/lib/analytics'
import { createSignedDownloadUrl, getStorageMode, isPaidFileAvailable } from '@/lib/storageService'
import { readLocalFile } from '@/lib/localStorage'

export const runtime = 'nodejs'

interface Params { params: Promise<{ id: string }> }

/**
 * Every rule that decides whether this user may have this file.
 * Used by both handlers below, so the two can never disagree.
 */
async function authorizeDownload(purchaseId: string) {
  const { profile } = await getCurrentUser()
  if (!profile) throw new FriendlyError('UNAUTHORIZED', 'Please sign in.', 401)

  const purchase = await db.purchase.findUnique({
    where: { id: purchaseId },
    include: {
      product: { include: { files: true } },
      refundRequest: true,
      licenseKey: true,
    },
  })
  if (!purchase) throw new FriendlyError('NOT_FOUND', 'Purchase not found.', 404)

  // Admins may download any purchase
  if (purchase.buyerId !== profile.id && profile.role !== 'admin') {
    throw new FriendlyError('FORBIDDEN', 'Not your purchase.', 403)
  }
  if (purchase.paymentStatus !== 'paid') {
    throw new FriendlyError('NOT_PAID', 'This purchase is not paid.', 400)
  }
  if (purchase.refundRequest && purchase.refundRequest.status === 'approved') {
    throw new FriendlyError('REFUNDED', 'Downloads are disabled for refunded purchases.', 400)
  }

  const paidFile = purchase.product.files.find((f) => !f.isPreview)
  if (!paidFile || !(await isPaidFileAvailable(paidFile.filePath))) {
    throw new FriendlyError('NO_FILE', 'The seller has not uploaded a downloadable file for this product.', 404)
  }
  return { profile, purchase, paidFile, filePath: paidFile.filePath as string }
}

/**
 * Verify the purchase, log the download, and return a URL for the file.
 * Supabase mode: a signed URL to the private bucket, valid for 60 seconds.
 * Local mode: the GET handler below, which repeats every check.
 */
export async function POST(req: NextRequest, { params }: Params) {
  try {
    const { id } = await params
    const { profile, purchase, paidFile, filePath } = await authorizeDownload(id)

    let signedUrl = `/api/purchases/${purchase.id}/download`
    let expiresAt: string | null = null
    if (getStorageMode() === 'supabase') {
      const result = await createSignedDownloadUrl(filePath, (paidFile.storageBucket as 'product-files') || 'product-files', 60)
      signedUrl = result.signedUrl
      expiresAt = new Date(Date.now() + result.expiresIn * 1000).toISOString()
    }

    const forwarded = req.headers.get('x-forwarded-for')
    await db.downloadLog.create({
      data: {
        buyerId: profile.id,
        productId: purchase.productId,
        purchaseId: purchase.id,
        fileId: paidFile.id,
        licenseKey: purchase.licenseKey?.key || null,
        ipAddress: forwarded ? forwarded.split(',')[0].trim() : null,
        userAgent: req.headers.get('user-agent') || null,
      },
    })
    await db.product.update({
      where: { id: purchase.productId },
      data: { downloadCount: { increment: 1 } },
    })
    await trackEvent({ event: AnalyticsEvents.DOWNLOAD_CLICK, userId: profile.id, entityType: 'purchase', entityId: id })

    return jsonResponse({
      signedUrl,
      fileName: paidFile.fileName,
      fileSize: paidFile.fileSize,
      expiresAt,
      message: 'Your download is ready.',
    })
  } catch (e) {
    return errorResponse(e)
  }
}

/** Stream a locally stored file. Only used when STORAGE_MODE=local. */
export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const { id } = await params
    if (getStorageMode() === 'supabase') throw new FriendlyError('NOT_FOUND', 'Not found.', 404)
    const { paidFile, filePath } = await authorizeDownload(id)

    const data = await readLocalFile(filePath)
    const fileName = encodeURIComponent(paidFile.fileName || 'download')
    return new Response(new Uint8Array(data), {
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Length': String(data.length),
        'Content-Disposition': `attachment; filename*=UTF-8''${fileName}`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (e) {
    return errorResponse(e)
  }
}
