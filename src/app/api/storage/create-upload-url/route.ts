import { NextRequest } from 'next/server'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { requireSeller } from '@/lib/auth'
import {
  createSignedUploadUrl, getStorageMode, sellerUploadFolder, validateFileType,
  type StorageBucket,
} from '@/lib/storageService'

export const runtime = 'nodejs'

// Per-kind rules — mirror the legacy server-relay upload routes
const KINDS: Record<string, { bucket: StorageBucket; maxMB: number; check: (mime: string) => boolean; prefix: string }> = {
  cover: {
    bucket: 'product-covers',
    maxMB: 5,
    check: (m) => validateFileType(m, 'image'),
    prefix: 'cover',
  },
  preview: {
    bucket: 'product-previews',
    maxMB: 10,
    check: (m) => m.startsWith('image/') ? validateFileType(m, 'image') : validateFileType(m, 'file'),
    prefix: 'preview',
  },
  paid: {
    bucket: 'product-files',
    maxMB: 100,
    check: (m) => validateFileType(m, 'file'),
    prefix: 'paid',
  },
}

// Issue a short-lived signed UPLOAD url so the browser can send the file
// directly to Supabase Storage (bypasses serverless request-body limits).
// In local storage mode the client falls back to the legacy FormData routes.
export async function POST(req: NextRequest) {
  try {
    const { seller } = await requireSeller()

    if (getStorageMode() !== 'supabase') {
      return jsonResponse({ mode: 'local' })
    }

    const body = await req.json().catch(() => ({}))
    const kind = String(body.kind || '')
    const productId = String(body.productId || '').replace(/[^a-zA-Z0-9_-]/g, '')
    const fileName = String(body.fileName || 'file')
    const mimeType = String(body.mimeType || 'application/octet-stream')
    const fileSize = Number(body.fileSize) || 0

    const rule = KINDS[kind]
    if (!rule) throw new FriendlyError('INVALID_KIND', 'kind must be cover | preview | paid.', 400)
    if (!productId) throw new FriendlyError('MISSING_PRODUCT', 'Product ID required.', 400)
    if (!rule.check(mimeType)) {
      throw new FriendlyError('INVALID_FILE_TYPE', `File type ${mimeType} is not allowed for ${kind} uploads.`, 400)
    }
    if (fileSize <= 0 || fileSize > rule.maxMB * 1024 * 1024) {
      throw new FriendlyError('FILE_TOO_LARGE', `Max ${kind} file size is ${rule.maxMB}MB.`, 400)
    }

    const ext = (fileName.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin'
    const path = `${sellerUploadFolder(seller.id, productId)}/${rule.prefix}-${Date.now()}.${ext}`
    const result = await createSignedUploadUrl(rule.bucket, path)

    return jsonResponse({
      mode: 'supabase',
      uploadUrl: result.uploadUrl,
      path: result.path,
      bucket: result.bucket,
      // SECURITY: publicUrl is null for the private product-files bucket
      publicUrl: result.publicUrl,
    })
  } catch (e) {
    return errorResponse(e)
  }
}
