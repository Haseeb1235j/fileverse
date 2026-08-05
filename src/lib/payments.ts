// FileVerse — shared payment mode + fee logic.
// Canonical source for which provider is active. Supports demo, Stripe, and
// Razorpay (test/live). Live modes are gated so real money can't turn on by
// accident.

export type PaymentMode = 'demo' | 'stripe' | 'razorpay'

export function getPaymentMode(): PaymentMode {
  const raw = (process.env.PAYMENT_MODE || 'demo').toLowerCase()
  if (raw === 'stripe' || raw === 'stripe_test' || raw === 'stripe_live') return 'stripe'
  if (raw === 'razorpay' || raw === 'razorpay_test' || raw === 'razorpay_live') return 'razorpay'
  return 'demo'
}

// True only when explicitly in Razorpay LIVE mode.
export function isRazorpayLive(): boolean {
  return (process.env.PAYMENT_MODE || '').toLowerCase() === 'razorpay_live'
}

const PLATFORM_FEE_PERCENT = Number(process.env.PLATFORM_FEE_PERCENT || 15)

// Platform keeps 15%, seller keeps 85% (fee percent is per-seller overridable).
export function calculatePlatformFee(amount: number, feePercent: number = PLATFORM_FEE_PERCENT): number {
  return +(amount * (feePercent / 100)).toFixed(2)
}

export function calculateSellerEarning(amount: number, feePercent: number = PLATFORM_FEE_PERCENT): number {
  return +(amount - calculatePlatformFee(amount, feePercent)).toFixed(2)
}
