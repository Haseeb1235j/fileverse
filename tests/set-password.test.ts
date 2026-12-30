import { describe, expect, it } from 'vitest'
import { POST as signinRoute } from '@/app/api/auth/signin/route'
import { db } from '@/lib/db'
import { setPassword } from '@/lib/setPassword'
import { call, createUser, PASSWORD } from './helpers'

const signIn = async (email: string, password: string) => (await call(signinRoute, { body: { email, password } })).status

describe('setting a password from the terminal', () => {
  it('replaces the old password', async () => {
    const user = await createUser('seller')
    await setPassword(user.email, 'a new p@ss#word')

    expect(await signIn(user.email, 'a new p@ss#word')).toBe(200)
    expect(await signIn(user.email, PASSWORD)).toBe(401)
  })

  it('unlocks an account whose password was replaced by a value that never matches', async () => {
    const user = await createUser()
    await db.profile.update({ where: { id: user.id }, data: { password: 'locked' } })
    expect(await signIn(user.email, 'locked')).toBe(401)

    await setPassword(user.email, 'long-enough-password')
    expect(await signIn(user.email, 'long-enough-password')).toBe(200)
  })

  it('refuses a short password and keeps the old one', async () => {
    const user = await createUser()
    await expect(setPassword(user.email, 'elevenchars')).rejects.toThrow('at least 12')
    expect(await signIn(user.email, PASSWORD)).toBe(200)
  })

  it('refuses an email that has no account', async () => {
    await expect(setPassword('nobody@example.test', 'long-enough-password')).rejects.toThrow('no account')
  })
})
