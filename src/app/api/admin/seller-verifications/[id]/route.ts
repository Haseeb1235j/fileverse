import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { requireAdmin } from '@/lib/auth'

export const runtime = 'nodejs'

interface Params { params: Promise<{ id: string }> }

// Approve / reject seller verification
export async function POST(req: NextRequest, { params }: Params) {
  try {
    const admin = await requireAdmin()
    const { id } = await params
    const body = await req.json().catch(() => ({}))
    const action = String(body.action || '') // approve | reject | verify_seller | suspend_seller
    if (!['approve', 'reject', 'verify_seller', 'suspend_seller'].includes(action)) {
      throw new FriendlyError('INVALID_ACTION', 'action must be approve | reject | verify_seller | suspend_seller', 400)
    }

    if (action === 'verify_seller' || action === 'suspend_seller') {
      const seller = await db.sellerProfile.findUnique({ where: { id } })
      if (!seller) throw new FriendlyError('NOT_FOUND', 'Seller not found.', 404)
      await db.sellerProfile.update({
        where: { id },
        data: {
          verificationStatus: action === 'verify_seller' ? 'verified' : 'unverified',
          sellerStatus: action === 'suspend_seller' ? 'suspended' : 'active',
        },
      })
      await db.moderationLog.create({
        data: { adminId: admin.id, action, targetType: 'seller', targetId: id },
      })
      return jsonResponse({ message: `Seller ${action === 'verify_seller' ? 'verified' : 'suspended'}.` })
    }

    const v = await db.sellerVerification.findUnique({ where: { id } })
    if (!v) throw new FriendlyError('NOT_FOUND', 'Verification record not found.', 404)
    const status = action === 'approve' ? 'approved' : 'rejected'
    const updated = await db.sellerVerification.update({ where: { id }, data: { status } })
    await db.moderationLog.create({
      data: { adminId: admin.id, action: `verification_${action}`, targetType: 'verification', targetId: id },
    })
    return jsonResponse({ verification: updated })
  } catch (e) {
    return errorResponse(e)
  }
}
