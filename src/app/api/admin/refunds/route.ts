import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse } from '@/lib/errors'
import { requireAdmin } from '@/lib/auth'

export const runtime = 'nodejs'

export async function GET() {
  try {
    await requireAdmin()
    const refunds = await db.refundRequest.findMany({
      include: {
        purchase: {
          include: {
            product: { select: { title: true, slug: true } },
            buyer: { select: { email: true, fullName: true } },
            seller: { select: { storeName: true, storeSlug: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    })
    return jsonResponse({ refunds })
  } catch (e) {
    return errorResponse(e)
  }
}
