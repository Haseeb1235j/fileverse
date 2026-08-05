import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { errorResponse, jsonResponse, FriendlyError } from '@/lib/errors'
import { requireSeller } from '@/lib/auth'
import { trackEvent, AnalyticsEvents } from '@/lib/analytics'
import { getPaymentMode, isStripeConfigured, createConnectAccount, createConnectAccountLink } from '@/lib/stripeService'

export const runtime = 'nodejs'

// Connect Stripe (demo simulation or real Stripe Connect Express onboarding)
export async function POST(_req: NextRequest) {
  try {
    const { profile, seller } = await requireSeller()

    // Demo mode: simulate Stripe connection
    if (getPaymentMode() !== 'stripe') {
      const updated = await db.sellerProfile.update({
        where: { id: seller.id },
        data: {
          stripeAccountId: `acct_demo_${seller.id.slice(0, 12)}`,
          stripeOnboardingComplete: true,
          stripeChargesEnabled: true,
          stripePayoutsEnabled: true,
          stripeDetailsSubmitted: true,
          stripeAccountStatus: 'connected',
          stripeLastSyncedAt: new Date(),
        },
      })
      await trackEvent({ event: AnalyticsEvents.SELLER_PAYOUT_CONNECTED, userId: profile.id, entityType: 'seller', entityId: seller.id })
      return jsonResponse({
        seller: updated,
        message: 'Stripe Connect (demo) connected successfully. In production, this redirects to Stripe Express onboarding.',
        demoMode: true,
      })
    }

    // Stripe mode: real Connect onboarding
    if (!isStripeConfigured()) {
      throw new FriendlyError('STRIPE_NOT_CONFIGURED', 'Stripe is not configured. Add STRIPE_SECRET_KEY.', 500)
    }

    // 1. Create or reuse Stripe Express account
    const result = await createConnectAccount(profile.email, profile.fullName || seller.storeName, seller.stripeAccountId)

    // 2. Save stripeAccountId if new
    if (result.isNew) {
      await db.sellerProfile.update({
        where: { id: seller.id },
        data: {
          stripeAccountId: result.accountId,
          stripeAccountStatus: 'pending',
        },
      })
    }

    // 3. Create onboarding link
    const link = await createConnectAccountLink(result.accountId)

    await trackEvent({ event: AnalyticsEvents.SELLER_PAYOUT_CONNECTED, userId: profile.id, entityType: 'seller', entityId: seller.id })

    return jsonResponse({
      onboardingUrl: link.url,
      accountId: result.accountId,
      isNew: result.isNew,
      message: 'Redirecting to Stripe Express onboarding...',
      demoMode: false,
    })
  } catch (e) {
    return errorResponse(e)
  }
}
