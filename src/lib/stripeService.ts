// FileVerse — Stripe Service
// Server-side Stripe helpers for checkout, webhook verification, and fee calculation.
//
// SECURITY: STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET are ONLY used in this file
// and in API route handlers. They are NEVER exposed to client components.

import Stripe from 'stripe'

// ─── Configuration ───

const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || ''
const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET || ''
const APP_URL = process.env.APP_URL || 'http://localhost:3000'
const PLATFORM_FEE_PERCENT = Number(process.env.PLATFORM_FEE_PERCENT || 15)

// Lazy-init Stripe client
let stripeClient: Stripe | null = null

function getStripe(): Stripe {
  if (stripeClient) return stripeClient
  if (!STRIPE_SECRET_KEY) {
    throw new Error('STRIPE_SECRET_KEY is not configured. Set PAYMENT_MODE=demo or add STRIPE_SECRET_KEY.')
  }
  stripeClient = new Stripe(STRIPE_SECRET_KEY)
  return stripeClient
}

// ─── Public API ───

export function isStripeConfigured(): boolean {
  return !!(STRIPE_SECRET_KEY && STRIPE_WEBHOOK_SECRET)
}

export function getPaymentMode(): 'demo' | 'stripe' {
  return process.env.PAYMENT_MODE === 'stripe' ? 'stripe' : 'demo'
}

export function calculatePlatformFee(amount: number, feePercent: number = PLATFORM_FEE_PERCENT): number {
  return +(amount * (feePercent / 100)).toFixed(2)
}

export function calculateSellerEarning(amount: number, feePercent: number = PLATFORM_FEE_PERCENT): number {
  return +(amount - calculatePlatformFee(amount, feePercent)).toFixed(2)
}

// ─── Checkout Session ───

export interface CheckoutSessionParams {
  productId: string
  productTitle: string
  productSlug: string
  amount: number           // In INR (or currency unit)
  currency: string         // e.g. "inr"
  buyerId: string
  buyerEmail: string
  sellerId: string
  sellerStripeAccountId?: string | null
  platformFeePercent: number
  licenseAgreed: boolean
  affiliateCode?: string | null
}

export interface CheckoutSessionResult {
  checkoutUrl: string
  sessionId: string
}

export async function createCheckoutSession(params: CheckoutSessionParams): Promise<CheckoutSessionResult> {
  const stripe = getStripe()

  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    success_url: `${APP_URL}/#/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${APP_URL}/#/product/${params.productSlug}?checkout=cancelled`,
    customer_email: params.buyerEmail,
    line_items: [
      {
        price_data: {
          currency: params.currency.toLowerCase(),
          product_data: {
            name: params.productTitle,
          },
          unit_amount: Math.round(params.amount * 100), // Stripe uses cents/paise
        },
        quantity: 1,
      },
    ],
    metadata: {
      buyerId: params.buyerId,
      productId: params.productId,
      sellerId: params.sellerId,
      licenseAgreed: params.licenseAgreed ? 'true' : 'false',
      platformFeePercent: String(params.platformFeePercent),
      affiliateCode: params.affiliateCode || '',
    },
    // If seller has Stripe Connect account, use transfer_data to send earnings directly
    ...(params.sellerStripeAccountId
      ? {
          payment_intent_data: {
            application_fee_amount: Math.round(calculatePlatformFee(params.amount, params.platformFeePercent) * 100),
            transfer_data: {
              destination: params.sellerStripeAccountId,
            },
          },
        }
      : {}),
  })

  return {
    checkoutUrl: session.url || '',
    sessionId: session.id,
  }
}

// ─── Webhook Verification ───

export function verifyWebhookSignature(rawBody: string | Buffer, signature: string): Stripe.Event {
  const stripe = getStripe()
  return stripe.webhooks.constructEvent(rawBody, signature, STRIPE_WEBHOOK_SECRET)
}

// ─── Refund ───

export async function createStripeRefund(paymentIntentId: string, amount?: number): Promise<Stripe.Refund> {
  const stripe = getStripe()
  return stripe.refunds.create({
    payment_intent: paymentIntentId,
    ...(amount ? { amount: Math.round(amount * 100) } : {}),
  })
}

// ─── Stripe Connect (Express accounts) ───

export interface ConnectAccountResult {
  accountId: string
  isNew: boolean
}

export async function createConnectAccount(sellerEmail: string, sellerName: string, existingAccountId?: string | null): Promise<ConnectAccountResult> {
  const stripe = getStripe()

  // Reuse existing account if present
  if (existingAccountId) {
    return { accountId: existingAccountId, isNew: false }
  }

  // Create new Express account
  const account = await stripe.accounts.create({
    type: 'express',
    email: sellerEmail,
    metadata: { platform: 'FileVerse', sellerName },
  })

  return { accountId: account.id, isNew: true }
}

export interface AccountLinkResult {
  url: string
}

export async function createConnectAccountLink(stripeAccountId: string): Promise<AccountLinkResult> {
  const stripe = getStripe()
  const link = await stripe.accountLinks.create({
    account: stripeAccountId,
    refresh_url: `${APP_URL}/#/seller?stripe=refresh`,
    return_url: `${APP_URL}/#/seller?stripe=return`,
    type: 'account_onboarding',
  })
  return { url: link.url }
}

export interface AccountStatus {
  chargesEnabled: boolean
  payoutsEnabled: boolean
  detailsSubmitted: boolean
  accountStatus: string  // not_connected | pending | active | restricted
}

export async function retrieveConnectAccount(stripeAccountId: string): Promise<Stripe.Account> {
  const stripe = getStripe()
  return stripe.accounts.retrieve(stripeAccountId)
}

export function getAccountStatus(account: Stripe.Account): AccountStatus {
  let status = 'not_connected'
  if (account.charges_enabled && account.payouts_enabled) {
    status = 'active'
  } else if (account.details_submitted) {
    status = 'pending'
  } else if (account.requirements?.disabled_reason) {
    status = 'restricted'
  } else {
    status = 'pending'
  }
  return {
    chargesEnabled: account.charges_enabled,
    payoutsEnabled: account.payouts_enabled,
    detailsSubmitted: account.details_submitted,
    accountStatus: status,
  }
}

export function calculateApplicationFeeAmount(amount: number, platformFeePercent: number = PLATFORM_FEE_PERCENT): number {
  return Math.round(calculatePlatformFee(amount, platformFeePercent) * 100)
}
