import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { POST as signup } from '@/app/api/auth/signup/route'
import { POST as createProductRoute } from '@/app/api/products/route'
import { POST as purchaseRoute } from '@/app/api/purchases/route'
import { POST as uploadPaidFile } from '@/app/api/storage/upload-paid-file/route'
import { cookieJar } from './cookie-jar'

export const PASSWORD = 'correct-horse'

let counter = 0
export const unique = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${++counter}`

type Handler = (req: NextRequest, ctx: { params: Promise<any> }) => Promise<Response>

interface CallOptions {
  method?: string
  body?: unknown
  form?: FormData
  headers?: Record<string, string>
  params?: Record<string, string>
}

/** Call a route handler the way Next.js does and return its status and JSON. */
export async function call(handler: Handler, options: CallOptions = {}) {
  const { body, form, headers, params = {} } = options
  const method = options.method ?? (body !== undefined || form ? 'POST' : 'GET')
  const req = new NextRequest('http://localhost:3000/api/test', {
    method,
    headers,
    body: form ?? (typeof body === 'string' ? body : JSON.stringify(body)),
  })
  const res = await handler(req, { params: Promise.resolve(params) })
  return { status: res.status, json: await res.json() }
}

export interface TestUser {
  id: string
  email: string
  sellerId: string
  cookie: string
}

export function signInAs(user: TestUser) {
  cookieJar.set('fv_session', user.cookie)
}

export function signOut() {
  cookieJar.clear()
}

/** Create an account through the real sign-up route. Leaves nobody signed in. */
export async function createUser(role: 'buyer' | 'seller' | 'admin' = 'buyer'): Promise<TestUser> {
  const email = `${unique(role)}@example.test`
  const { status, json } = await call(signup, {
    body: { email, password: PASSWORD, fullName: `Test ${role}`, role, storeSlug: unique('store') },
  })
  if (status !== 200) throw new Error(`Sign-up failed: ${JSON.stringify(json)}`)
  const user = { id: json.profile.id, email, sellerId: json.seller?.id ?? '', cookie: cookieJar.get('fv_session')! }
  signOut()
  // Sign-up never creates admins, so promote the account directly.
  if (role === 'admin') await db.profile.update({ where: { id: user.id }, data: { role: 'admin' } })
  return user
}

export async function upload(content: string | Buffer, options: { name?: string; type?: string } = {}) {
  const form = new FormData()
  const { name = 'guide.md', type = 'text/markdown' } = options
  form.set('file', new File([new Uint8Array(Buffer.from(content))], name, { type }))
  form.set('productId', 'draft-1')
  return call(uploadPaidFile, { form })
}

export const listing = (overrides: Record<string, unknown> = {}) => ({
  title: unique('Handbook'),
  shortDescription: 'A short guide used by the tests.',
  description: 'A longer description of the guide used by the tests.',
  category: 'study_notes',
  price: 200,
  status: 'pending',
  ...overrides,
})

/** Upload a file and create a product for it as this seller. Approved unless told otherwise. */
export async function createProduct(
  seller: TestUser,
  options: { content?: string; approved?: boolean; overrides?: Record<string, unknown> } = {},
) {
  signInAs(seller)
  const file = await upload(options.content ?? 'file content')
  if (file.status !== 200) throw new Error(`Upload failed: ${JSON.stringify(file.json)}`)
  const { status, json } = await call(createProductRoute, {
    body: listing({
      paidFileName: file.json.fileName,
      paidFilePath: file.json.path,
      paidFileSize: file.json.fileSize,
      paidFileType: file.json.mimeType,
      ...options.overrides,
    }),
  })
  signOut()
  if (status !== 200) throw new Error(`Create failed: ${JSON.stringify(json)}`)
  if (options.approved !== false) {
    await db.product.update({ where: { id: json.product.id }, data: { status: 'approved' } })
  }
  return { id: json.product.id as string, slug: json.product.slug as string, filePath: file.json.path as string }
}

/** Buy a product as this user, who stays signed in. */
export async function buy(buyer: TestUser, productId: string) {
  signInAs(buyer)
  return call(purchaseRoute, { body: { productId } })
}
