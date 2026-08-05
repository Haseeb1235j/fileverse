import { jsonResponse } from '@/lib/errors'
import { getPaymentMode } from '@/lib/payments'
import { isRazorpayConfigured, getRazorpayKeyId } from '@/lib/razorpayService'

export const runtime = 'nodejs'

// Public: tells the frontend which checkout path to use.
// Returns ONLY the publishable Razorpay key id — never any secret.
export async function GET() {
  const mode = getPaymentMode()
  return jsonResponse({
    mode,                                                    // 'demo' | 'stripe' | 'razorpay'
    razorpayKeyId: mode === 'razorpay' && isRazorpayConfigured() ? getRazorpayKeyId() : null,
  })
}
