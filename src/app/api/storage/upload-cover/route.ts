import { NextRequest } from 'next/server'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { requireSeller } from '@/lib/auth'
import { uploadProductCover, sellerUploadFolder } from '@/lib/storageService'

export const runtime = 'nodejs'

// Upload a product cover image.
// Accepts multipart/form-data with: file (image), productId (string)
// Returns: { url, path, fileName, fileSize }
export async function POST(req: NextRequest) {
  try {
    const { seller } = await requireSeller()
    const formData = await req.formData()
    const file = formData.get('file') as File | null
    const productId = String(formData.get('productId') || '')

    if (!file) throw new FriendlyError('MISSING_FILE', 'No file provided.', 400)
    if (!productId) throw new FriendlyError('MISSING_PRODUCT', 'Product ID required.', 400)

    const buffer = Buffer.from(await file.arrayBuffer())
    const result = await uploadProductCover(buffer, file.name, file.type, sellerUploadFolder(seller.id, productId))

    return jsonResponse({
      url: result.url,
      path: result.path,
      fileName: result.fileName,
      fileSize: result.fileSize,
      message: 'Cover image uploaded successfully.',
    })
  } catch (e) {
    return errorResponse(e)
  }
}
