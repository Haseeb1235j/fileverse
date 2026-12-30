import crypto from 'node:crypto'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { GET as getProduct } from '@/app/api/products/[id]/route'
import { GET as listPurchases, POST as purchaseRoute } from '@/app/api/purchases/route'
import { GET as sellerDashboard } from '@/app/api/sellers/me/route'
import { GET as stats } from '@/app/api/stats/route'
import { POST as razorpayWebhook } from '@/app/api/webhooks/razorpay/route'
import { db } from '@/lib/db'
import { buy, call, createProduct, createUser, signInAs, type TestUser } from './helpers'

let seller: TestUser
let buyer: TestUser

beforeAll(async () => {
  seller = await createUser('seller')
  buyer = await createUser('buyer')
})

const purchaseCount = (productId: string) => db.purchase.count({ where: { productId } })

describe('buying a product in demo mode', () => {
  it('creates the purchase, receipt, licence key and seller earning', async () => {
    const product = await createProduct(seller)
    const salesBefore = (await call(stats)).json.sales
    const { status, json } = await buy(buyer, product.id)
    expect(status).toBe(200)

    const purchase = await db.purchase.findUniqueOrThrow({
      where: { id: json.purchase.id },
      include: { receipt: true, licenseKey: true, product: true },
    })
    // The platform keeps 15% of 200
    expect(purchase).toMatchObject({ buyerId: buyer.id, paymentStatus: 'paid', amount: 200, platformFee: 30, sellerEarning: 170 })
    expect(purchase.receipt?.amount).toBe(200)
    expect(purchase.licenseKey?.key).toBeTruthy()
    expect(purchase.product.salesCount).toBe(1)

    const library = (await call(listPurchases)).json.purchases
    expect(library.map((p: { id: string }) => p.id)).toContain(purchase.id)
    expect((await call(stats)).json.sales).toBe(salesBefore + 1)
  })

  it('shows up in the seller\'s stats', async () => {
    const newSeller = await createUser('seller')
    const product = await createProduct(newSeller)
    await buy(buyer, product.id)

    signInAs(newSeller)
    const { json } = await call(sellerDashboard)
    expect(json.stats).toMatchObject({ productCount: 1, approvedCount: 1, grossSales: 200, platformFees: 30, netEarnings: 170 })
    expect(json.seller).toMatchObject({ totalSales: 1, totalEarnings: 170 })
  })

  it('is offered on the product page although the seller has no Stripe account', async () => {
    const product = await createProduct(seller)
    const canCheckOut = async () => (await call(getProduct, { params: { id: product.id } })).json.sellerStripeReady
    expect(await canCheckOut()).toBe(true)
    vi.stubEnv('PAYMENT_MODE', 'stripe')
    expect(await canCheckOut()).toBe(false)
  })
})

describe('purchases that are refused', () => {
  it('needs a signed-in buyer', async () => {
    const product = await createProduct(seller)
    expect((await call(purchaseRoute, { body: { productId: product.id } })).status).toBe(401)
    expect(await purchaseCount(product.id)).toBe(0)
  })

  it('rejects a second purchase of the same product', async () => {
    const product = await createProduct(seller)
    expect((await buy(buyer, product.id)).status).toBe(200)
    expect((await buy(buyer, product.id)).json.code).toBe('ALREADY_OWNED')
    expect(await purchaseCount(product.id)).toBe(1)
  })

  it('rejects your own, an unapproved and a file-less product', async () => {
    const own = await createProduct(seller)
    expect((await buy(seller, own.id)).json.code).toBe('OWN_PRODUCT')

    const pending = await createProduct(seller, { approved: false })
    expect((await buy(buyer, pending.id)).json.code).toBe('NOT_AVAILABLE')

    const empty = await createProduct(seller, { overrides: { paidFileName: null, paidFilePath: null } })
    expect((await buy(buyer, empty.id)).json.code).toBe('NO_FILE')
  })
})

describe('with real payments turned on', () => {
  it('does not hand out paid products without a payment, but still gives away free ones', async () => {
    const paid = await createProduct(seller)
    const free = await createProduct(seller, { overrides: { price: 0, isFree: true } })
    for (const mode of ['stripe', 'razorpay_test']) {
      vi.stubEnv('PAYMENT_MODE', mode)
      expect((await buy(buyer, paid.id)).status).toBe(402)
    }
    expect((await buy(buyer, free.id)).status).toBe(200)
    expect(await purchaseCount(paid.id)).toBe(0)
  })

  it('unlocks the product once for a correctly signed Razorpay webhook', async () => {
    const product = await createProduct(seller)
    const body = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: `pay_${product.id}`,
            order_id: `order_${product.id}`,
            amount: 20000,
            currency: 'INR',
            notes: { buyerId: buyer.id, productId: product.id, sellerId: seller.sellerId, platformFeePercent: '15' },
          },
        },
      },
    })
    const send = (signature: string) => call(razorpayWebhook, { body, headers: { 'x-razorpay-signature': signature } })

    expect((await send('forged')).status).toBe(400)
    expect(await purchaseCount(product.id)).toBe(0)

    const signature = crypto.createHmac('sha256', 'only-for-tests').update(body).digest('hex')
    expect((await send(signature)).json.duplicate).toBe(false)
    expect((await send(signature)).json.duplicate).toBe(true) // Razorpay retries webhooks
    expect(await purchaseCount(product.id)).toBe(1)
  })
})
