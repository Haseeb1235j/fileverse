import { db } from '@/lib/db'
import { getStorageMode, isStorageConfigured } from '@/lib/storageService'
import { isStripeConfigured } from '@/lib/stripeService'
import { getPaymentMode } from '@/lib/payments'
import { isRazorpayConfigured } from '@/lib/razorpayService'
import { describeDatabaseConfigProblem } from '@/lib/databaseConfig'
import { version } from '../../../../package.json'

export const runtime = 'nodejs'

export async function GET() {
  const start = Date.now()
  let dbOk = false
  let dbError: string | null = null

  try {
    await db.profile.count()
    dbOk = true
  } catch (e) {
    // The raw message contains host names: keep it in the server logs.
    console.error('[health] database check failed', e)
    dbError = describeDatabaseConfigProblem(process.env.DATABASE_URL, !!process.env.VERCEL)
      ?? 'The database is configured but could not be queried. Check the credentials, that it is running, and that the schema was pushed.'
  }

  const latency = Date.now() - start

  return Response.json({
    status: dbOk ? 'ok' : 'degraded',
    timestamp: new Date().toISOString(),
    version,
    mode: getPaymentMode() === 'demo' ? 'demo' : 'production',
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
