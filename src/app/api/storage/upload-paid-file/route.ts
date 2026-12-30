import { NextRequest } from 'next/server'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { requireSeller } from '@/lib/auth'
import { uploadPaidProductFile, sellerUploadFolder } from '@/lib/storageService'

export const runtime = 'nodejs'

// Upload a paid product file (PRIVATE bucket — no public URL returned).
// Returns: { path, fileName, fileSize } (NO url — paid files are private)
export async function POST(req: NextRequest) {
  try {
    const { seller } = await requireSeller()
    const formData = await req.formData()
    const file = formData.get('file') as File | null
    const productId = String(formData.get('productId') || '')

    if (!file) throw new FriendlyError('MISSING_FILE', 'No file provided.', 400)
    if (!productId) throw new FriendlyError('MISSING_PRODUCT', 'Product ID required.', 400)

    const buffer = Buffer.from(await file.arrayBuffer())
    const result = await uploadPaidProductFile(buffer, file.name, file.type, sellerUploadFolder(seller.id, productId))

    // SECURITY: Do NOT return url — paid files are private.
    // Only return path, fileName, fileSize for DB storage.
    return jsonResponse({
      path: result.path,
      bucket: result.bucket,
      fileName: result.fileName,
      fileSize: result.fileSize,
      mimeType: result.mimeType,
      message: 'Paid file uploaded successfully. This file is private and only accessible via signed URL after purchase.',
    })
  } catch (e) {
    return errorResponse(e)
  }
}
