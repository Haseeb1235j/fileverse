import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { requireAdmin } from '@/lib/auth'
import { attachProductsToClaims } from '@/lib/claims'

export const runtime = 'nodejs'

export async function GET() {
  try {
    await requireAdmin()
    const rawClaims = await db.copyrightClaim.findMany({
      include: {
        claimant: { select: { email: true, fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    })
    const claims = await attachProductsToClaims(rawClaims)
    return jsonResponse({ claims })
  } catch (e) {
    return errorResponse(e)
  }
}
