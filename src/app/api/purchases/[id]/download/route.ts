import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { getCurrentUser } from '@/lib/auth'
import { trackEvent, AnalyticsEvents } from '@/lib/analytics'
import { createSignedDownloadUrl, getStorageMode } from '@/lib/storageService'

export const runtime = 'nodejs'

interface Params { params: Promise<{ id: string }> }

/**
 * Create-signed-download equivalent.
 *
 * Flow:
 * 1. Verify logged-in user.
 * 2. Verify purchase exists.
 * 3. Verify purchase belongs to current user.
 * 4. Verify purchase status is paid (not refunded/failed/disputed).
 * 5. Generate short-lived signed URL (demo: simulated token).
 * 6. Log the download with buyer info, license key, IP, user agent.
 * 7. Return signed URL (or demo message).
 */
export async function POST(req: NextRequest, { params }: Params) {
  try {
    const { id } = await params
    const { profile } = await getCurrentUser()
    if (!profile) throw new FriendlyError('UNAUTHORIZED', 'Please sign in.', 401)

    // 2. Verify purchase exists
    const purchase = await db.purchase.findUnique({
      where: { id },
      include: {
        product: { include: { files: true } },
        refundRequest: true,
        licenseKey: true,
      },
    })
    if (!purchase) throw new FriendlyError('NOT_FOUND', 'Purchase not found.', 404)

    // 3. Verify purchase belongs to current user (admin can download any)
    if (purchase.buyerId !== profile.id && profile.role !== 'admin') {
      throw new FriendlyError('FORBIDDEN', 'Not your purchase.', 403)
    }

    // 4. Verify purchase status is paid
    if (purchase.paymentStatus !== 'paid') {
      throw new FriendlyError('NOT_PAID', 'This purchase is not paid.', 400)
    }
    if (purchase.refundRequest && purchase.refundRequest.status === 'approved') {
      throw new FriendlyError('REFUNDED', 'Downloads are disabled for refunded purchases.', 400)
    }

    // 5. Find the paid file
    const paidFile = purchase.product.files.find((f) => !f.isPreview)
    if (!paidFile) throw new FriendlyError('NO_FILE', 'No downloadable file available.', 404)

    // 6. Generate signed URL (Supabase: real signed URL; Local: simulated)
    const storageMode = getStorageMode()
    let signedUrl: string | null = null
    let expiresInSeconds = 60

    if (storageMode === 'supabase' && paidFile.filePath && !paidFile.filePath.startsWith('local:')) {
      // Production: generate real Supabase signed URL from private bucket
      const result = await createSignedDownloadUrl(paidFile.filePath, (paidFile.storageBucket as 'product-files') || 'product-files', 60)
      signedUrl = result.signedUrl
      expiresInSeconds = result.expiresIn
    }

    const expiresAt = new Date(Date.now() + expiresInSeconds * 1000)
    const token = `${purchase.id}.${paidFile.id}.${Date.now().toString(36)}`

    // 7. Log the download
    const userAgent = req.headers.get('user-agent') || null
    const forwarded = req.headers.get('x-forwarded-for')
    const ipAddress = forwarded ? forwarded.split(',')[0].trim() : null
    await db.downloadLog.create({
      data: {
        buyerId: profile.id,
        productId: purchase.productId,
        purchaseId: purchase.id,
        fileId: paidFile.id,
        licenseKey: purchase.licenseKey?.key || null,
        ipAddress,
        userAgent,
      },
    })

    // Bump download count
    await db.product.update({
      where: { id: purchase.productId },
      data: { downloadCount: { increment: 1 } },
    })

    await trackEvent({ event: AnalyticsEvents.DOWNLOAD_CLICK, userId: profile.id, entityType: 'purchase', entityId: id })

    return jsonResponse({
      simulated: !signedUrl,
      signedUrl,  // null in demo mode, real URL in Supabase mode
      fileName: paidFile.fileName,
      fileSize: paidFile.fileSize,
      token,
      expiresAt: expiresAt.toISOString(),
      message: signedUrl
        ? 'Secure download link generated. This link expires in 60 seconds.'
        : 'Demo download simulated. In production, FileVerse generates a secure signed download link from private Supabase Storage.',
    })
  } catch (e) {
    return errorResponse(e)
  }
}
