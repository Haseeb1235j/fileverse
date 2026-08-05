import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse } from '@/lib/errors'

export const runtime = 'nodejs'

export async function GET(_req: NextRequest) {
  try {
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    const events = await db.analyticsEvent.findMany({
      where: { createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
      take: 500,
    })
    const byType = new Map<string, number>()
    for (const e of events) {
      byType.set(e.event, (byType.get(e.event) || 0) + 1)
    }
    return jsonResponse({
      total: events.length,
      byType: Array.from(byType.entries()).map(([event, count]) => ({ event, count })),
      recent: events.slice(0, 50),
    })
  } catch (e) {
    return errorResponse(e)
  }
}
