import { NextRequest } from 'next/server'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { getCurrentUser } from '@/lib/auth'

export const runtime = 'nodejs'

// Trigger a full re-seed (admin only)
export async function POST(_req: NextRequest) {
  try {
    const { profile } = await getCurrentUser()
    if (!profile || profile.role !== 'admin') {
      throw new FriendlyError('FORBIDDEN', 'Admin only.', 403)
    }
    process.env.FV_SEED_IMPORT = '1'
    const { main } = await import('../../../../scripts/seed')
    await main()
    return jsonResponse({ message: 'Database re-seeded.' })
  } catch (e) {
    return errorResponse(e)
  }
}
