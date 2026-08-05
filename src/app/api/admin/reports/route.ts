import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse } from '@/lib/errors'
import { requireAdmin } from '@/lib/auth'

export const runtime = 'nodejs'

export async function GET() {
  try {
    await requireAdmin()
    const reports = await db.report.findMany({
      include: {
        product: { select: { title: true, slug: true, status: true } },
        reporter: { select: { email: true, fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    })
    return jsonResponse({ reports })
  } catch (e) {
    return errorResponse(e)
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdmin()
    const body = await req.json().catch(() => ({}))
    const id = String(body.id || '')
    const status = String(body.status || 'open')
    if (!id) return jsonResponse({ error: 'id required' }, 400)
    const updated = await db.report.update({
      where: { id },
      data: { status },
    })
    await db.moderationLog.create({
      data: { adminId: admin.id, action: `report_${status}`, targetType: 'report', targetId: id },
    })
    return jsonResponse({ report: updated })
  } catch (e) {
    return errorResponse(e)
  }
}
