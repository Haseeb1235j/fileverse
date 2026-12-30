import crypto from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { GET as adminOverview } from '@/app/api/admin/overview/route'
import { GET as me } from '@/app/api/auth/me/route'
import { POST as resetPassword } from '@/app/api/auth/reset-password/route'
import { POST as signin } from '@/app/api/auth/signin/route'
import { POST as signout } from '@/app/api/auth/signout/route'
import { POST as signup } from '@/app/api/auth/signup/route'
import { POST as createProductRoute } from '@/app/api/products/route'
import { POST as becomeSeller } from '@/app/api/sellers/me/become/route'
import { db } from '@/lib/db'
import { cookieJar } from './cookie-jar'
import { call, createUser, listing, PASSWORD, signInAs, unique } from './helpers'

function forgeToken(payload: object, secret: string) {
  const json = Buffer.from(JSON.stringify(payload)).toString('base64url')
  return `${json}.${crypto.createHmac('sha256', secret).update(json).digest('hex')}`
}

describe('sign up', () => {
  it('creates the account, signs it in and never returns the password', async () => {
    const email = `${unique('new')}@example.test`
    const { status, json } = await call(signup, { body: { email: `  ${email.toUpperCase()} `, password: PASSWORD } })

    expect(status).toBe(200)
    expect(json.profile).toMatchObject({ email, role: 'buyer' })
    expect(json.profile).not.toHaveProperty('password')
    expect((await call(me)).json.profile.email).toBe(email)

    const stored = await db.profile.findUniqueOrThrow({ where: { email } })
    expect(stored.password).not.toContain(PASSWORD)
  })

  it('does not let anyone sign up as an admin', async () => {
    const { json } = await call(signup, { body: { email: `${unique('x')}@example.test`, password: PASSWORD, role: 'admin' } })
    expect(json.profile.role).toBe('buyer')
  })

  it('rejects weak passwords, bad emails and taken emails', async () => {
    const user = await createUser()
    const attempt = async (email: string, password: string) => (await call(signup, { body: { email, password } })).json.code

    expect(await attempt('someone@example.test', '123')).toBe('WEAK_PASSWORD')
    expect(await attempt('not-an-email', PASSWORD)).toBe('INVALID_EMAIL')
    expect(await attempt(user.email, 'a-different-password')).toBe('EMAIL_TAKEN')
    expect(cookieJar.size).toBe(0)
  })
})

describe('sign in and out', () => {
  it('accepts the right password and ends the session on sign out', async () => {
    const user = await createUser()
    const { status, json } = await call(signin, { body: { email: user.email, password: PASSWORD } })
    expect(status).toBe(200)
    expect(json.profile).not.toHaveProperty('password')
    expect((await call(me)).json.profile.id).toBe(user.id)

    await call(signout, { method: 'POST' })
    expect(cookieJar.size).toBe(0)
  })

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const user = await createUser()
    const wrong = await call(signin, { body: { email: user.email, password: 'wrong' } })
    const unknown = await call(signin, { body: { email: 'nobody@example.test', password: 'wrong' } })

    expect(wrong.status).toBe(401)
    expect(unknown).toEqual(wrong)
    expect(cookieJar.size).toBe(0)
  })

  it('blocks an address after ten failed attempts', async () => {
    const user = await createUser()
    const attempt = (password: string) =>
      call(signin, { body: { email: user.email, password }, headers: { 'x-forwarded-for': '203.0.113.7' } })

    for (let i = 0; i < 10; i++) expect((await attempt('wrong')).status).toBe(401)
    expect((await attempt(PASSWORD)).status).toBe(429)
  })
})

describe('sessions', () => {
  it('ignores forged, changed and expired cookies', async () => {
    const admin = await createUser('admin')
    const claims = { uid: admin.id, email: admin.email, role: 'admin' }
    const later = Date.now() + 60_000
    const isSignedIn = async (cookie: string) => {
      cookieJar.set('fv_session', cookie)
      return (await call(adminOverview)).status === 200
    }

    // The first one shows that a correct signature does work.
    expect(await isSignedIn(forgeToken({ ...claims, exp: later }, 'only-for-tests'))).toBe(true)
    expect(await isSignedIn(forgeToken({ ...claims, exp: later }, 'fileverse-dev-secret-change-me'))).toBe(false)
    expect(await isSignedIn(forgeToken({ ...claims, exp: Date.now() - 1 }, 'only-for-tests'))).toBe(false)

    const buyer = await createUser()
    const [adminClaims] = admin.cookie.split('.')
    const [, buyerSignature] = buyer.cookie.split('.')
    expect(await isSignedIn(`${adminClaims}.${buyerSignature}`)).toBe(false)
  })

  it('refuses to run in production without a session secret', async () => {
    const user = await createUser()
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('SESSION_SECRET', '')
    const { status, json } = await call(signin, { body: { email: user.email, password: PASSWORD } })
    expect(status).toBe(503)
    expect(json.code).toBe('AUTH_NOT_CONFIGURED')
  })
})

describe('roles', () => {
  it('keeps admin routes for admins', async () => {
    expect((await call(adminOverview)).status).toBe(401)
    for (const role of ['buyer', 'seller'] as const) {
      signInAs(await createUser(role))
      expect((await call(adminOverview)).status).toBe(403)
    }
    signInAs(await createUser('admin'))
    expect((await call(adminOverview)).status).toBe(200)
  })

  it('trusts the role in the database, not the one in the cookie', async () => {
    const buyer = await createUser()
    const claims = { uid: buyer.id, email: buyer.email, role: 'admin', exp: Date.now() + 60_000 }
    cookieJar.set('fv_session', forgeToken(claims, 'only-for-tests'))
    expect((await call(adminOverview)).status).toBe(403)
  })

  it('lets a buyer sell only after opening a store', async () => {
    const buyer = await createUser()
    signInAs(buyer)
    expect((await call(createProductRoute, { body: listing() })).json.code).toBe('SELLER_REQUIRED')

    const opened = await call(becomeSeller, {
      body: { storeName: unique('shop'), storeDescription: 'Test store', contactEmail: buyer.email },
    })
    expect(opened.status).toBe(200)
    expect((await call(createProductRoute, { body: listing() })).status).toBe(200)
  })
})

describe('password reset', () => {
  it('is off in production, where it would let anyone take over an account', async () => {
    const user = await createUser()
    vi.stubEnv('NODE_ENV', 'production')
    const { status } = await call(resetPassword, { body: { email: user.email, newPassword: 'taken-over' } })
    expect(status).toBe(501)
    vi.unstubAllEnvs()

    expect((await call(signin, { body: { email: user.email, password: 'taken-over' } })).status).toBe(401)
    expect((await call(signin, { body: { email: user.email, password: PASSWORD } })).status).toBe(200)
  })
})
