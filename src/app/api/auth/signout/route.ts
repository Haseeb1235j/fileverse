import { clearSessionCookie } from '@/lib/auth'
import { errorResponse, jsonResponse } from '@/lib/errors'

export const runtime = 'nodejs'

export async function POST() {
  try {
    await clearSessionCookie()
    return jsonResponse({ message: 'Signed out.' })
  } catch (e) {
    return errorResponse(e)
  }
}
