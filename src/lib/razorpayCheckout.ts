'use client'

// FileVerse — client-side Razorpay Checkout helper.
// Loads the official SDK on demand and opens the payment modal.
// Only the publishable key id + order id are used here — no secrets.

interface RazorpayInstance { open: () => void }
interface RazorpayConstructor { new (options: Record<string, unknown>): RazorpayInstance }
declare global {
  interface Window { Razorpay?: RazorpayConstructor }
}

let sdkPromise: Promise<boolean> | null = null

export function loadRazorpaySdk(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false)
  if (window.Razorpay) return Promise.resolve(true)
  if (sdkPromise) return sdkPromise
  sdkPromise = new Promise((resolve) => {
    const s = document.createElement('script')
    s.src = 'https://checkout.razorpay.com/v1/checkout.js'
    s.onload = () => resolve(true)
    s.onerror = () => resolve(false)
    document.body.appendChild(s)
  })
  return sdkPromise
}

export interface RazorpaySuccess {
  razorpay_payment_id: string
  razorpay_order_id: string
  razorpay_signature: string
}

export interface RazorpayOpenOptions {
  keyId: string
  orderId: string
  amount: number
  currency: string
  description: string
  prefillEmail?: string
  prefillName?: string
  themeColor?: string
  onSuccess: (resp: RazorpaySuccess) => void
  onDismiss: () => void
}

export async function openRazorpayCheckout(opts: RazorpayOpenOptions): Promise<void> {
  const ok = await loadRazorpaySdk()
  if (!ok || !window.Razorpay) throw new Error('Could not load Razorpay. Check your connection and try again.')
  const rzp = new window.Razorpay({
    key: opts.keyId,
    order_id: opts.orderId,
    amount: opts.amount,
    currency: opts.currency,
    name: 'FileVerse',
    description: opts.description,
    prefill: { email: opts.prefillEmail, name: opts.prefillName },
    theme: { color: opts.themeColor || '#7c3aed' },
    handler: (resp: RazorpaySuccess) => opts.onSuccess(resp),
    modal: { ondismiss: () => opts.onDismiss() },
  })
  rzp.open()
}
