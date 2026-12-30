import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { hashPassword, setSessionCookie } from '@/lib/auth'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'

export const runtime = 'nodejs'

// Reset a password without proving who you are: local development only.
// Allowing this in production would let anyone take over any account by email
// address. It needs an emailed one-time link first (see ROADMAP.md).
export async function POST(req: NextRequest) {
  try {
    if (process.env.NODE_ENV === 'production') {
      throw new FriendlyError('RESET_UNAVAILABLE', 'Password reset is not available yet, because this site cannot send email.', 501)
    }
    const body = await req.json().catch(() => ({}))
    const email = String(body.email || '').trim().toLowerCase()
    const newPassword = String(body.newPassword || '')

    if (!email || !newPassword) {
      throw new FriendlyError('MISSING_FIELDS', 'Email and new password are required.', 400)
    }
    if (newPassword.length < 6) {
      throw new FriendlyError('WEAK_PASSWORD', 'Password must be at least 6 characters.', 400)
    }

    const profile = await db.profile.findUnique({ where: { email } })
    if (!profile) {
      // For security in production, you'd return the same message whether or not the email exists.
      // In demo mode, be explicit so the user knows what to do.
      throw new FriendlyError(
        'NOT_FOUND',
        'No account found with that email. Try one of the demo accounts below, or sign up with a new email.',
        404,
      )
    }

    const updated = await db.profile.update({
      where: { id: profile.id },
      data: { password: hashPassword(newPassword) },
    })

    // Sign them in immediately after reset
    const seller = await db.sellerProfile.findUnique({ where: { userId: profile.id } })
    await setSessionCookie(updated.id, updated.email, updated.role)

    const { password: _pw, ...safe } = updated
    return jsonResponse({
      profile: safe,
      seller,
      message: 'Password reset successful. You are now signed in.',
    })
  } catch (e) {
    return errorResponse(e)
  }
}
