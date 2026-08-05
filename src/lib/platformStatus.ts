// FileVerse — platform safe mode (admin toggleable)

import { db } from './db'

const DEFAULTS: Record<string, string> = {
  marketplace_enabled: 'true',
  checkout_enabled: 'true',
  seller_uploads_enabled: 'true',
  downloads_enabled: 'true',
  maintenance_message: '',
}

export async function getPlatformStatus(): Promise<{
  marketplaceEnabled: boolean
  checkoutEnabled: boolean
  sellerUploadsEnabled: boolean
  downloadsEnabled: boolean
  maintenanceMessage: string
}> {
  try {
    const rows = await db.platformSetting.findMany()
    const map = new Map(rows.map((r) => [r.key, r.value]))
    const get = (k: string) => map.get(k) ?? DEFAULTS[k] ?? ''
    return {
      marketplaceEnabled: get('marketplace_enabled') === 'true',
      checkoutEnabled: get('checkout_enabled') === 'true',
      sellerUploadsEnabled: get('seller_uploads_enabled') === 'true',
      downloadsEnabled: get('downloads_enabled') === 'true',
      maintenanceMessage: get('maintenance_message'),
    }
  } catch {
    return {
      marketplaceEnabled: true,
      checkoutEnabled: true,
      sellerUploadsEnabled: true,
      downloadsEnabled: true,
      maintenanceMessage: '',
    }
  }
}

export async function setPlatformFlag(key: string, value: string) {
  return db.platformSetting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  })
}
