import { expect, it } from 'vitest'
import { GET as featuredStore } from '@/app/api/featured-store/route'
import { GET as storePage } from '@/app/api/sellers/[slug]/route'
import { db } from '@/lib/db'
import { call, createUser, unique } from './helpers'

const addProducts = (sellerId: string, count: number, status: string) =>
  db.product.createMany({
    data: Array.from({ length: count }, () => ({ sellerId, status, title: 'Listing', slug: unique('listing') })),
  })

it('links the menu to an open store that has products', async () => {
  const [biggest, suspended, unapproved] = await Promise.all([
    createSeller(), createSeller(), createSeller(),
  ])
  await addProducts(biggest.id, 50, 'approved')
  await addProducts(suspended.id, 60, 'approved')
  await addProducts(unapproved.id, 70, 'pending')
  await db.sellerProfile.update({ where: { id: suspended.id }, data: { sellerStatus: 'suspended' } })

  const { status, json } = await call(featuredStore)
  expect(status).toBe(200)
  expect(json.store).toEqual({ storeName: biggest.storeName, storeSlug: biggest.storeSlug })
  expect((await call(storePage, { method: 'GET', params: { slug: json.store.storeSlug } })).status).toBe(200)

  await db.product.deleteMany({ where: { sellerId: { in: [biggest.id, suspended.id, unapproved.id] } } })
})

async function createSeller() {
  const user = await createUser('seller')
  return db.sellerProfile.findUniqueOrThrow({ where: { id: user.sellerId } })
}
