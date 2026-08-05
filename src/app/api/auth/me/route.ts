import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { errorResponse, jsonResponse } from '@/lib/errors'

export const runtime = 'nodejs'

export async function GET() {
  try {
    const { profile, seller } = await getCurrentUser()
    if (!profile) return jsonResponse({ profile: null, seller: null })
    const { password: _pw, ...safe } = profile
    return jsonResponse({ profile: safe, seller })
  } catch (e) {
    return errorResponse(e)
  }
}

// Update profile
export async function PATCH(req: Request) {
  try {
    const { profile } = await getCurrentUser()
    if (!profile) return jsonResponse({ error: 'Unauthorized' }, 401)
    const body = await req.json().catch(() => ({}))
    const data: Record<string, unknown> = {}
    if (typeof body.fullName === 'string') data.fullName = body.fullName
    if (typeof body.username === 'string') data.username = body.username || null
    if (typeof body.bio === 'string') data.bio = body.bio
    if (typeof body.country === 'string') data.country = body.country
    if (typeof body.avatarUrl === 'string') data.avatarUrl = body.avatarUrl
    const updated = await db.profile.update({ where: { id: profile.id }, data })
    const { password: _pw, ...safe } = updated
    return jsonResponse({ profile: safe })
  } catch (e) {
    return errorResponse(e)
  }
}
