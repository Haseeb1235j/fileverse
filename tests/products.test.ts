import { beforeAll, describe, expect, it, vi } from 'vitest'
import { POST as moderate } from '@/app/api/admin/moderation/[id]/route'
import { GET as getProduct } from '@/app/api/products/[id]/route'
import { GET as listProducts, PATCH as updateProduct, POST as createProductRoute } from '@/app/api/products/route'
import { GET as getStore } from '@/app/api/sellers/[slug]/route'
import { GET as sellerDashboard } from '@/app/api/sellers/me/route'
import { db } from '@/lib/db'
import { readLocalFile } from '@/lib/localStorage'
import { call, createProduct, createUser, listing, signInAs, signOut, upload, type TestUser } from './helpers'

let seller: TestUser
let otherSeller: TestUser
let admin: TestUser

beforeAll(async () => {
  seller = await createUser('seller')
  otherSeller = await createUser('seller')
  admin = await createUser('admin')
})

const publicIds = async () => (await call(listProducts)).json.products.map((p: { id: string }) => p.id)
const statusOf = async (id: string) => (await db.product.findUniqueOrThrow({ where: { id } })).status

describe('uploading a paid file', () => {
  it('stores the exact bytes in the seller\'s own folder and returns no public URL', async () => {
    signInAs(seller)
    const bytes = Buffer.from([0, 1, 2, 250, 255])
    const { status, json } = await upload(bytes, { name: 'pack.zip', type: 'application/zip' })

    expect(status).toBe(200)
    expect(json).toMatchObject({ fileName: 'pack.zip', fileSize: 5 })
    expect(json).not.toHaveProperty('url')
    expect(json.path).toContain(`${seller.sellerId}/`)
    expect((await readLocalFile(json.path)).equals(bytes)).toBe(true)
  })

  it('needs a seller account', async () => {
    expect((await upload('x')).status).toBe(401)
    signInAs(await createUser('buyer'))
    expect((await upload('x')).status).toBe(403)
  })

  it('rejects file types that are not allowed', async () => {
    signInAs(seller)
    expect((await upload('<p></p>', { name: 'page.html', type: 'text/html' })).json.code).toBe('INVALID_FILE_TYPE')
  })

  it('refuses local storage on Vercel, where the file would be lost', async () => {
    signInAs(seller)
    vi.stubEnv('VERCEL', '1')
    expect((await upload('x')).json.code).toBe('STORAGE_NOT_CONFIGURED')
  })
})

describe('publishing a product', () => {
  it('stays hidden until an admin approves it', async () => {
    const product = await createProduct(seller, { approved: false })
    const approve = () => call(moderate, { body: { action: 'approve' }, params: { id: product.id } })
    expect(await statusOf(product.id)).toBe('pending')
    expect(await publicIds()).not.toContain(product.id)
    expect((await call(getProduct, { params: { id: product.slug } })).status).toBe(404)

    signInAs(seller)
    expect((await approve()).status).toBe(403)
    signInAs(admin)
    expect((await approve()).status).toBe(200)

    signOut()
    expect(await publicIds()).toContain(product.id)
    expect((await call(getProduct, { params: { id: product.slug } })).status).toBe(200)
  })

  it('does not let a seller approve or feature their own product', async () => {
    signInAs(seller)
    const created = await call(createProductRoute, { body: listing({ status: 'approved' }) })
    expect(created.json.product.status).toBe('pending')

    const { json } = await call(updateProduct, {
      method: 'PATCH',
      body: { id: created.json.product.id, status: 'approved', isFeatured: true },
    })
    expect(json.product).toMatchObject({ status: 'pending', isFeatured: false })
  })

  it('reviews an approved product again after an edit, and keeps a suspended one suspended', async () => {
    const product = await createProduct(seller)
    signInAs(seller)
    const edit = () =>
      call(updateProduct, { method: 'PATCH', body: { id: product.id, description: 'Changed', status: 'approved' } })

    await edit()
    expect(await statusOf(product.id)).toBe('pending')
    await db.product.update({ where: { id: product.id }, data: { status: 'suspended' } })
    await edit()
    expect(await statusOf(product.id)).toBe('suspended')
  })

  it('only lets the owner edit it', async () => {
    const product = await createProduct(seller)
    signInAs(otherSeller)
    const { status } = await call(updateProduct, { method: 'PATCH', body: { id: product.id, price: 1 } })
    expect(status).toBe(403)
  })

  it('does not let a seller attach a file they did not upload', async () => {
    const victim = await createProduct(seller)
    const own = await createProduct(otherSeller)
    const sneaky = `local:${otherSeller.sellerId}/../${victim.filePath.replace('local:', '')}`

    signInAs(otherSeller)
    for (const paidFilePath of [victim.filePath, sneaky]) {
      const created = await call(createProductRoute, { body: listing({ paidFileName: 'stolen.md', paidFilePath }) })
      expect(created.json.code).toBe('INVALID_FILE')
      const edited = await call(updateProduct, { method: 'PATCH', body: { id: own.id, paidFilePath } })
      expect(edited.json.code).toBe('INVALID_FILE')
    }
  })
})

describe('categories', () => {
  it('work on a new database that was never seeded', async () => {
    await db.product.updateMany({ data: { categoryId: null } })
    await db.category.deleteMany()
    signInAs(seller)
    const { status, json } = await call(createProductRoute, { body: listing({ category: 'games' }) })
    expect(status).toBe(200)
    expect(json.product.categoryId).toBe('games')
  })

  it('must be one of the listed ones', async () => {
    signInAs(seller)
    const { status, json } = await call(createProductRoute, { body: listing({ category: 'made_up' }) })
    expect(status).toBe(400)
    expect(json.code).toBe('INVALID_CATEGORY')
  })
})

describe('the private file path', () => {
  it('reaches the seller who edits the product, and nobody else', async () => {
    const product = await createProduct(seller)
    const store = await db.sellerProfile.findUniqueOrThrow({ where: { id: seller.sellerId } })
    const publicResponses = [
      await call(listProducts),
      await call(getProduct, { params: { id: product.id } }),
      await call(getStore, { params: { slug: store.storeSlug } }),
    ]
    for (const { status, json } of publicResponses) {
      expect(status).toBe(200)
      expect(JSON.stringify(json)).toContain(product.id)
      expect(JSON.stringify(json)).not.toContain(product.filePath)
    }

    signInAs(seller)
    const own = (await call(sellerDashboard)).json.products.find((p: { id: string }) => p.id === product.id)
    expect(own.paidFilePath).toBe(product.filePath)
  })
})
