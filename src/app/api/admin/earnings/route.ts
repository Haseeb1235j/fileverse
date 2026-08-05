import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse } from '@/lib/errors'
import { requireAdmin } from '@/lib/auth'

export const runtime = 'nodejs'

export async function GET() {
  try {
    await requireAdmin()
    // SellerEarning has no purchase relation in the schema (purchaseId is a plain
    // scalar), so fetch the purchases separately and stitch them in.
    const rawEarnings = await db.sellerEarning.findMany({
      include: {
        seller: { select: { storeName: true, storeSlug: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    })
    const purchaseIds = rawEarnings.map((e) => e.purchaseId).filter((id): id is string => !!id)
    const purchases = await db.purchase.findMany({
      where: { id: { in: purchaseIds } },
      include: { product: { select: { title: true } } },
    })
    const purchaseMap = new Map(purchases.map((p) => [p.id, p]))
    const earnings = rawEarnings.map((e) => ({
      ...e,
      purchase: e.purchaseId ? purchaseMap.get(e.purchaseId) || null : null,
    }))
    const bySeller = new Map<string, { storeName: string; storeSlug: string; gross: number; fee: number; net: number; available: number; reversed: number }>()
    for (const e of earnings) {
      const key = e.sellerId
      const prev = bySeller.get(key) || { storeName: e.seller.storeName, storeSlug: e.seller.storeSlug, gross: 0, fee: 0, net: 0, available: 0, reversed: 0 }
      prev.gross += e.grossAmount
      prev.fee += e.platformFee
      prev.net += e.netAmount
      if (e.status === 'available') prev.available += e.netAmount
      if (e.status === 'reversed') prev.reversed += e.netAmount
      bySeller.set(key, prev)
    }
    return jsonResponse({
      earnings,
      bySeller: Array.from(bySeller.entries()).map(([sellerId, v]) => ({ sellerId, ...v })),
    })
  } catch (e) {
    return errorResponse(e)
  }
}
