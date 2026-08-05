import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { jsonResponse } from '@/lib/errors'
import { verifyWebhookSignature, getAccountStatus, getPaymentMode } from '@/lib/stripeService'
import type Stripe from 'stripe'

export const runtime = 'nodejs'

// Stripe Connect webhook — handles account.updated events
// Syncs seller's Stripe Connect status automatically when Stripe sends updates.
export async function POST(req: NextRequest) {
  const connectSecret = process.env.STRIPE_CONNECT_WEBHOOK_SECRET

  // If no Connect webhook secret configured
  if (!connectSecret) {
    if (process.env.NODE_ENV === 'production') {
      return jsonResponse({ error: 'STRIPE_CONNECT_WEBHOOK_SECRET not configured' }, 500)
    }
    console.warn('[Stripe Connect Webhook] STRIPE_CONNECT_WEBHOOK_SECRET not configured. Skipping in dev mode.')
    return jsonResponse({ received: true, skipped: 'connect webhook not configured (dev mode)' })
  }

  // In demo mode, no need to process
  if (getPaymentMode() !== 'stripe') {
    return jsonResponse({ received: true, skipped: 'demo mode' })
  }

  // Read raw body + signature
  const rawBody = await req.text()
  const signature = req.headers.get('stripe-signature') || ''

  // Verify signature
  let event
  try {
    // verifyWebhookSignature uses STRIPE_WEBHOOK_SECRET by default — but for Connect we need a different secret
    // We need to verify with the Connect-specific secret
    const stripe = (await import('stripe')).default
    const stripeClient = new stripe(process.env.STRIPE_SECRET_KEY || '')
    event = stripeClient.webhooks.constructEvent(rawBody, signature, connectSecret)
  } catch {
    return jsonResponse({ error: 'Invalid signature' }, 400)
  }

  // Handle account.updated
  if (event.type === 'account.updated') {
    const account = event.data.object as Stripe.Account
    const accountId = account.id

    // Find seller by stripeAccountId
    const seller = await db.sellerProfile.findFirst({
      where: { stripeAccountId: accountId },
    })

    if (!seller) {
      console.warn(`[Stripe Connect Webhook] No seller found for account ${accountId}`)
      return jsonResponse({ received: true, warning: 'No seller found for this account' })
    }

    // Get status from account
    const status = getAccountStatus(account)

    // Update seller profile
    await db.sellerProfile.update({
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

    console.log(`[Stripe Connect Webhook] Updated seller ${seller.storeName}: ${status.accountStatus} (charges=${status.chargesEnabled}, payouts=${status.payoutsEnabled})`)
    return jsonResponse({ received: true, sellerId: seller.id, accountStatus: status.accountStatus })
  }

  // Unhandled event type
  return jsonResponse({ received: true, type: event.type })
}
