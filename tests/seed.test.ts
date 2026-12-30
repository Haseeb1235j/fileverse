import { beforeEach, describe, expect, it, vi } from 'vitest'
import { POST as signin } from '@/app/api/auth/signin/route'
import { GET as featured } from '@/app/api/products/featured/route'
import { GET as sellerDashboard } from '@/app/api/sellers/me/route'
import { db } from '@/lib/db'
import { DEMO_ACCOUNTS, DEMO_STORE_SLUG } from '@/lib/demoAccounts'
import { isPaidFileAvailable } from '@/lib/storageService'
import { seed } from '../prisma/seed'
import { call } from './helpers'

const inSampleStore = { seller: { storeSlug: DEMO_STORE_SLUG } }

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
})

describe('npm run db:seed', () => {
  it('fills a new database once, however often it runs', async () => {
    await seed()
    await seed()

    const products = await db.product.findMany({ where: inSampleStore, include: { files: true } })
    expect(products).toHaveLength(5)
    for (const product of products) {
      expect(product.title).toMatch(/^\[Sample\] /)
      expect(product.ratingCount).toBe(0)
      expect(product.files).toHaveLength(1)
      expect(await isPaidFileAvailable(product.files[0].filePath)).toBe(true)
    }
    expect(await db.purchase.count({ where: { product: inSampleStore } })).toBe(2)
    expect((await call(featured)).json.products).toHaveLength(4)
  })

  it('gives the sample seller stats that match the sample purchases', async () => {
    await seed()
    await call(signin, { body: DEMO_ACCOUNTS.seller })
    const { json } = await call(sellerDashboard)
    expect(json.stats).toMatchObject({ productCount: 5, approvedCount: 5, grossSales: 199 + 149 })
    expect(json.seller.totalSales).toBe(2)
  })

  it('refuses a hosted database without hosted file storage', async () => {
    vi.stubEnv('DATABASE_URL', 'postgresql://user:pass@db.example.test:5432/app')
    await expect(seed()).rejects.toThrow('STORAGE_MODE=supabase')
  })
})
