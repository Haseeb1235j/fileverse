import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse } from '@/lib/errors'
import { requireAdmin } from '@/lib/auth'

export const runtime = 'nodejs'

export async function GET() {
  try {
    await requireAdmin()
    const verifications = await db.sellerVerification.findMany({
      include: { seller: { select: { storeName: true, storeSlug: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    })
    const sellers = await db.sellerProfile.findMany({
      select: { id: true, storeName: true, storeSlug: true, verificationStatus: true, userId: true },
      orderBy: { createdAt: 'desc' },
    })
    return jsonResponse({ verifications, sellers })
  } catch (e) {
    return errorResponse(e)
  }
}
