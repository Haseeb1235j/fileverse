import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { requireSeller } from '@/lib/auth'
import { getPaymentMode, isStripeConfigured, retrieveConnectAccount, getAccountStatus } from '@/lib/stripeService'

export const runtime = 'nodejs'

// Sync seller's Stripe Connect account status from Stripe
export async function POST(_req: NextRequest) {
  try {
    const { seller } = await requireSeller()

    // Demo mode: return current status
    if (getPaymentMode() !== 'stripe') {
      return jsonResponse({
        seller,
        message: 'Demo mode — Stripe status is simulated.',
        demoMode: true,
      })
    }

    if (!isStripeConfigured()) {
      throw new FriendlyError('STRIPE_NOT_CONFIGURED', 'Stripe is not configured.', 500)
    }

    if (!seller.stripeAccountId) {
      return jsonResponse({
        accountStatus: 'not_connected',
        chargesEnabled: false,
        payoutsEnabled: false,
        detailsSubmitted: false,
        message: 'No Stripe account connected. Click "Connect Stripe" to start onboarding.',
      })
    }

    // Retrieve account from Stripe
    const account = await retrieveConnectAccount(seller.stripeAccountId)
    const status = getAccountStatus(account)

    // Update seller profile
    const updated = await db.sellerProfile.update({
      where: { id: seller.id },
      data: {
        stripeChargesEnabled: status.chargesEnabled,
        stripePayoutsEnabled: status.payoutsEnabled,
        stripeDetailsSubmitted: status.detailsSubmitted,
        stripeAccountStatus: status.accountStatus,
        stripeOnboardingComplete: status.chargesEnabled && status.payoutsEnabled,
        stripeLastSyncedAt: new Date(),
      },
    })

    return jsonResponse({
      seller: updated,
      chargesEnabled: status.chargesEnabled,
      payoutsEnabled: status.payoutsEnabled,
      detailsSubmitted: status.detailsSubmitted,
      accountStatus: status.accountStatus,
      message: `Stripe status synced: ${status.accountStatus}`,
    })
  } catch (e) {
    return errorResponse(e)
  }
}
