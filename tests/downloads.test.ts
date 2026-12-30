import { rm } from 'node:fs/promises'
import path from 'node:path'
import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it } from 'vitest'
import { POST as resolveRefund } from '@/app/api/admin/refunds/[id]/route'
import { GET as streamFile, POST as requestDownload } from '@/app/api/purchases/[id]/download/route'
import { POST as requestRefund } from '@/app/api/purchases/[id]/refund/route'
import { db } from '@/lib/db'
import { buy, call, createProduct, createUser, signInAs, signOut, type TestUser } from './helpers'

const CONTENT = '# Guide\n\nNaïve café ✓'

let buyer: TestUser
let purchaseId: string
let product: Awaited<ReturnType<typeof createProduct>>

const askForUrl = () => call(requestDownload, { method: 'POST', params: { id: purchaseId } })
const stream = () =>
  streamFile(new NextRequest('http://localhost:3000/api/test'), { params: Promise.resolve({ id: purchaseId }) })

/** Both handlers must refuse: the second one is what actually sends the file. */
async function expectRefused(status: number) {
  expect((await askForUrl()).status).toBe(status)
  expect((await stream()).status).toBe(status)
}

beforeEach(async () => {
  buyer = await createUser('buyer')
  product = await createProduct(await createUser('seller'), { content: CONTENT })
  const { json } = await buy(buyer, product.id)
  purchaseId = json.purchase.id
})

describe('downloading a purchase', () => {
  it('delivers the file the seller uploaded and logs the download', async () => {
    const { status, json } = await askForUrl()
    expect(status).toBe(200)
    expect(json).toMatchObject({ signedUrl: `/api/purchases/${purchaseId}/download`, fileName: 'guide.md' })

    const res = await stream()
    expect(await res.text()).toBe(CONTENT)
    expect(res.headers.get('content-disposition')).toContain('guide.md')
    expect(res.headers.get('cache-control')).toContain('no-store')

    expect(await db.downloadLog.count({ where: { purchaseId, buyerId: buyer.id } })).toBe(1)
    expect((await db.product.findUniqueOrThrow({ where: { id: product.id } })).downloadCount).toBe(1)
  })

  it('works for an admin', async () => {
    signInAs(await createUser('admin'))
    expect((await stream()).status).toBe(200)
  })

  it('is refused to visitors and other users', async () => {
    signOut()
    await expectRefused(401)
    signInAs(await createUser('buyer'))
    await expectRefused(403)
    expect(await db.downloadLog.count({ where: { purchaseId } })).toBe(0)
  })

  it('stops when the refund is approved, and stays off once it is processed', async () => {
    const { json } = await call(requestRefund, { body: { reason: 'Not what I expected' }, params: { id: purchaseId } })
    expect((await stream()).status).toBe(200) // only asked for, not decided yet

    const admin = await createUser('admin')
    for (const action of ['approve', 'process']) {
      signInAs(admin)
      expect((await call(resolveRefund, { body: { action }, params: { id: json.refundRequest.id } })).status).toBe(200)
      signInAs(buyer)
      await expectRefused(400)
    }
    const earning = await db.sellerEarning.findFirstOrThrow({ where: { purchaseId } })
    expect(earning.status).toBe('reversed')
  })

  it('says so when the stored file is gone', async () => {
    await rm(path.join(process.env.LOCAL_STORAGE_DIR!, product.filePath.replace('local:', '')))
    await expectRefused(404)
  })
})
