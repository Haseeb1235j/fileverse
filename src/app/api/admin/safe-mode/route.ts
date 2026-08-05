import { NextRequest } from 'next/server'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { requireAdmin } from '@/lib/auth'
import { getPlatformStatus, setPlatformFlag } from '@/lib/platformStatus'

export const runtime = 'nodejs'

export async function GET() {
  try {
    await requireAdmin()
    const status = await getPlatformStatus()
    return jsonResponse({ status })
  } catch (e) {
    return errorResponse(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin()
    const body = await req.json().catch(() => ({}))
    const allowed = ['marketplace_enabled', 'checkout_enabled', 'seller_uploads_enabled', 'downloads_enabled', 'maintenance_message']
    const updates: Record<string, string> = {}
    for (const k of allowed) {
      if (k in body) {
        const v = body[k]
        updates[k] = typeof v === 'boolean' ? (v ? 'true' : 'false') : String(v)
      }
    }
    if (Object.keys(updates).length === 0) throw new FriendlyError('NO_FIELDS', 'No valid flags supplied.', 400)
    for (const [k, v] of Object.entries(updates)) {
      await setPlatformFlag(k, v)
    }
    const status = await getPlatformStatus()
    return jsonResponse({ status, message: 'Platform flags updated.' })
  } catch (e) {
    return errorResponse(e)
  }
}
