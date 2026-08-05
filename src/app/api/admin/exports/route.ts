import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { requireAdmin } from '@/lib/auth'
import { buildCsv } from '@/lib/finance'

export const runtime = 'nodejs'

export async function GET(req: NextRequest) {
  try {
    await requireAdmin()
    const url = new URL(req.url)
    const type = url.searchParams.get('type') || 'purchases'
    let rows: Record<string, unknown>[] = []
    let columns: { key: string; label: string }[] = []
    let fileName = `${type}.csv`

    switch (type) {
      case 'purchases': {
        const data = await db.purchase.findMany({ include: { product: { select: { title: true } }, buyer: { select: { email: true } } }, orderBy: { createdAt: 'desc' }, take: 500 })
        rows = data.map((p) => ({ id: p.id, date: p.createdAt.toISOString(), buyer: p.buyer.email, product: p.product.title, amount: p.amount, currency: p.currency, fee: p.platformFee, seller_earning: p.sellerEarning, status: p.paymentStatus, reference: p.paymentReference }))
        columns = [
          { key: 'id', label: 'ID' }, { key: 'date', label: 'Date' }, { key: 'buyer', label: 'Buyer' }, { key: 'product', label: 'Product' },
          { key: 'amount', label: 'Amount' }, { key: 'currency', label: 'Currency' }, { key: 'fee', label: 'Platform fee' }, { key: 'seller_earning', label: 'Seller earning' },
          { key: 'status', label: 'Status' }, { key: 'reference', label: 'Reference' },
        ]
        break
      }
      case 'refunds': {
        const data = await db.refundRequest.findMany({ include: { purchase: { include: { buyer: { select: { email: true } } } } }, orderBy: { createdAt: 'desc' }, take: 500 })
        rows = data.map((r) => ({ id: r.id, date: r.createdAt.toISOString(), buyer: r.purchase?.buyer.email, reason: r.reason, amount: r.amount, status: r.status }))
        columns = [{ key: 'id', label: 'ID' }, { key: 'date', label: 'Date' }, { key: 'buyer', label: 'Buyer' }, { key: 'reason', label: 'Reason' }, { key: 'amount', label: 'Amount' }, { key: 'status', label: 'Status' }]
        break
      }
      case 'disputes': {
        const data = await db.dispute.findMany({ orderBy: { createdAt: 'desc' }, take: 500 })
        rows = data.map((d) => ({ id: d.id, date: d.createdAt.toISOString(), reason: d.reason || '', amount: d.amount, status: d.status, reference: d.stripeDisputeId || '' }))
        columns = [{ key: 'id', label: 'ID' }, { key: 'date', label: 'Date' }, { key: 'reason', label: 'Reason' }, { key: 'amount', label: 'Amount' }, { key: 'status', label: 'Status' }, { key: 'reference', label: 'Reference' }]
        break
      }
      case 'seller_earnings': {
        const data = await db.sellerEarning.findMany({ include: { seller: { select: { storeName: true } } }, orderBy: { createdAt: 'desc' }, take: 500 })
        rows = data.map((e) => ({ id: e.id, date: e.createdAt.toISOString(), store: e.seller.storeName, gross: e.grossAmount, fee: e.platformFee, net: e.netAmount, status: e.status }))
        columns = [{ key: 'id', label: 'ID' }, { key: 'date', label: 'Date' }, { key: 'store', label: 'Store' }, { key: 'gross', label: 'Gross' }, { key: 'fee', label: 'Fee' }, { key: 'net', label: 'Net' }, { key: 'status', label: 'Status' }]
        break
      }
      case 'payouts': {
        const data = await db.payoutLog.findMany({ include: { seller: { select: { storeName: true } } }, orderBy: { createdAt: 'desc' }, take: 500 })
        rows = data.map((p) => ({ id: p.id, date: p.createdAt.toISOString(), store: p.seller.storeName, amount: p.amount, status: p.status, reference: p.reference || '' }))
        columns = [{ key: 'id', label: 'ID' }, { key: 'date', label: 'Date' }, { key: 'store', label: 'Store' }, { key: 'amount', label: 'Amount' }, { key: 'status', label: 'Status' }, { key: 'reference', label: 'Reference' }]
        break
      }
      case 'platform_revenue': {
        const data = await db.purchase.findMany({ where: { paymentStatus: 'paid' }, orderBy: { createdAt: 'desc' }, take: 1000 })
        const totalAmount = data.reduce((s, p) => s + p.amount, 0)
        const totalFee = data.reduce((s, p) => s + p.platformFee, 0)
        rows = [{ metric: 'total_sales', value: totalAmount }, { metric: 'platform_revenue', value: totalFee }, { metric: 'sellers_paid', value: data.length }]
        columns = [{ key: 'metric', label: 'Metric' }, { key: 'value', label: 'Value' }]
        fileName = 'platform_revenue.csv'
        break
      }
      default:
        throw new FriendlyError('INVALID_TYPE', 'Unknown export type.', 400)
    }

    const csv = buildCsv(rows, columns)
    await db.exportLog.create({ data: { type, fileName, rowCount: rows.length } })

    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${fileName}"`,
      },
    })
  } catch (e) {
    return errorResponse(e)
  }
}
