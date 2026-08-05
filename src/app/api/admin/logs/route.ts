import { db } from '@/lib/db'
import { errorResponse, jsonResponse } from '@/lib/errors'
import { requireAdmin } from '@/lib/auth'

export const runtime = 'nodejs'

export async function GET() {
  try {
    await requireAdmin()
    const logs = await db.moderationLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
    })
    return jsonResponse({ logs })
  } catch (e) {
    return errorResponse(e)
  }
}
