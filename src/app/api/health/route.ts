import { db } from '@/lib/db'
import { getStorageMode, isStorageConfigured } from '@/lib/storageService'
import { isStripeConfigured } from '@/lib/stripeService'
import { getPaymentMode } from '@/lib/payments'
import { isRazorpayConfigured } from '@/lib/razorpayService'

export const runtime = 'nodejs'

export async function GET() {
  const start = Date.now()
  let dbOk = false
  let dbError: string | null = null

  try {
    await db.profile.count()
    dbOk = true
  } catch (e) {
    dbError = e instanceof Error ? e.message : 'Unknown DB error'
  }

  const latency = Date.now() - start

  return Response.json({
    status: dbOk ? 'ok' : 'degraded',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    mode: process.env.PAYMENT_MODE === 'live' ? 'production' : 'demo',
    database: {
      connected: dbOk,
      latency: `${latency}ms`,
      error: dbError,
    },
    auth: {
      sessionSecret: process.env.SESSION_SECRET ? 'configured' : 'default (dev only)',
    },
    payments: {
      mode: getPaymentMode(),
      stripe: isStripeConfigured() ? 'configured' : 'not configured',
      razorpay: isRazorpayConfigured() ? 'configured' : 'not configured',
      razorpayWebhook: process.env.RAZORPAY_WEBHOOK_SECRET ? 'configured' : 'not configured',
      stripeWebhook: process.env.STRIPE_WEBHOOK_SECRET ? 'configured' : 'not configured',
      payouts: 'not enabled yet',
      platformFeePercent: process.env.PLATFORM_FEE_PERCENT || '15',
    },
    storage: {
      mode: getStorageMode(),
      configured: isStorageConfigured(),
      supabase: process.env.SUPABASE_URL ? 'configured' : 'not configured',
      note: getStorageMode() === 'local'
        ? 'Demo mode: cover images stored as base64. Production requires Supabase Storage.'
        : 'Production mode: files stored in Supabase Storage buckets.',
    },
  }, {
    status: dbOk ? 200 : 503,
  })
}
