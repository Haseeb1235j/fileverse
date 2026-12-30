import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'

export const runtime = 'nodejs'

interface Params { params: Promise<{ slug: string }> }

export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const { slug } = await params
    // Fetch seller + storefront + approved products in ONE query (single DB round trip)
    const sellerWithProducts = await db.sellerProfile.findUnique({
      where: { storeSlug: slug },
      include: {
        storefront: true,
        user: { select: { fullName: true, avatarUrl: true } },
        products: {
          where: { status: 'approved' },
          orderBy: { createdAt: 'desc' },
        },
      },
    })
    if (!sellerWithProducts) throw new FriendlyError('NOT_FOUND', 'Store not found.', 404)
    if (sellerWithProducts.sellerStatus === 'suspended') {
      throw new FriendlyError('STORE_SUSPENDED', 'This store is no longer available.', 410)
    }

    const { products, stripeAccountId: _account, ...seller } = sellerWithProducts

    return jsonResponse({
      seller,
      products,
      contactAvailable: !!seller.contactEmail,
    })
  } catch (e) {
    return errorResponse(e)
  }
}
