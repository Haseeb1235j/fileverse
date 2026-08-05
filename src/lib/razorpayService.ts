// FileVerse — Razorpay Service (server-side only).
//
// SECURITY: RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET are used ONLY in
// this file and API route handlers. They are NEVER sent to the client.
// RAZORPAY_KEY_ID is publishable (needed to open the Checkout modal) and is the
// only value safe to expose to the browser.

import Razorpay from 'razorpay'
import crypto from 'crypto'
import { isRazorpayLive } from './payments'

const KEY_ID = process.env.RAZORPAY_KEY_ID || ''
const KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || ''
const WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || ''

let client: Razorpay | null = null

function getClient(): Razorpay {
  if (client) return client
  if (!KEY_ID || !KEY_SECRET) {
    throw new Error('RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not configured.')
  }
  // Safety: live keys must never be used unless PAYMENT_MODE=razorpay_live.
  if (KEY_ID.startsWith('rzp_live_') && !isRazorpayLive()) {
    throw new Error('Live Razorpay keys detected but PAYMENT_MODE is not razorpay_live. Refusing to use live keys.')
  }
  client = new Razorpay({ key_id: KEY_ID, key_secret: KEY_SECRET })
  return client
}

export function isRazorpayConfigured(): boolean {
  return !!(KEY_ID && KEY_SECRET)
}

// Publishable — safe to send to the browser for the Checkout modal.
export function getRazorpayKeyId(): string {
  return KEY_ID
}

export interface RazorpayOrderResult {
  orderId: string
  amount: number    // in paise
  currency: string
}

export async function createRazorpayOrder(params: {
  amount: number            // in major units (INR)
  currency: string
  receipt: string
  notes: Record<string, string>
}): Promise<RazorpayOrderResult> {
  const rp = getClient()
  const order = await rp.orders.create({
    amount: Math.round(params.amount * 100),   // Razorpay uses paise
    currency: params.currency || 'INR',
    receipt: params.receipt,
    notes: params.notes,
  })
  return {
    orderId: order.id,
    amount: typeof order.amount === 'string' ? parseInt(order.amount, 10) : order.amount,
    currency: order.currency,
  }
}

// Webhook signature: HMAC-SHA256 of the RAW body using RAZORPAY_WEBHOOK_SECRET.
export function verifyWebhookSignature(rawBody: string, signature: string): boolean {
  if (!WEBHOOK_SECRET || !signature) return false
  const expected = crypto.createHmac('sha256', WEBHOOK_SECRET).update(rawBody).digest('hex')
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, 'utf8'), Buffer.from(signature, 'utf8'))
  } catch {
    return false
  }
}

// Client-callback signature: HMAC-SHA256 of `${orderId}|${paymentId}` using KEY_SECRET.
// Defense-in-depth — the webhook is the source of truth, but we also verify the
// browser's success callback before showing "confirming".
export function verifyPaymentSignature(orderId: string, paymentId: string, signature: string): boolean {
  if (!KEY_SECRET || !signature) return false
  const expected = crypto.createHmac('sha256', KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex')
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, 'utf8'), Buffer.from(signature, 'utf8'))
  } catch {
    return false
  }
}

export async function createRazorpayRefund(paymentId: string, amount?: number) {
  const rp = getClient()
  return rp.payments.refund(paymentId, amount ? { amount: Math.round(amount * 100) } : {})
}
