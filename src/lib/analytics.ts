// FileVerse — analytics event tracker

import { db } from './db'

export async function trackEvent(opts: {
  event: string
  userId?: string
  entityType?: string
  entityId?: string
  metadata?: Record<string, unknown>
}) {
  try {
    await db.analyticsEvent.create({
      data: {
        event: opts.event,
        userId: opts.userId || null,
        entityType: opts.entityType || null,
        entityId: opts.entityId || null,
        metadata: opts.metadata ? JSON.stringify(opts.metadata) : null,
      },
    })
  } catch {
    // analytics failure must never crash UI
  }
}

export const AnalyticsEvents = {
  PRODUCT_VIEW: 'product_view',
  PREVIEW_CLICK: 'preview_click',
  WISHLIST_ADD: 'wishlist_add',
  WISHLIST_REMOVE: 'wishlist_remove',
  CHECKOUT_START: 'checkout_start',
  PURCHASE_SUCCESS: 'purchase_success',
  DOWNLOAD_CLICK: 'download_click',
  REFUND_REQUESTED: 'refund_requested',
  REFUND_PROCESSED: 'refund_processed',
  AFFILIATE_CLICK: 'affiliate_click',
  AFFILIATE_CONVERSION: 'affiliate_conversion',
  COPYRIGHT_CLAIM_SUBMITTED: 'copyright_claim_submitted',
  PRODUCT_SUBMITTED: 'product_submitted',
  ADMIN_ACTION: 'admin_action',
  SELLER_PAYOUT_CONNECTED: 'seller_payout_connected',
} as const
