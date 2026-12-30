// Sets the password of an existing account. Used by scripts/set-password.ts,
// not by the site: whoever runs it already has access to the database.

import { db } from './db'
import { hashPassword } from './password'

export const MIN_NEW_PASSWORD_LENGTH = 10

/** Returns what is wrong with the password, or null if it can be used. */
export function describePasswordProblem(password: string): string | null {
  if (password.length < MIN_NEW_PASSWORD_LENGTH) return `Use at least ${MIN_NEW_PASSWORD_LENGTH} characters.`
  if (password !== password.trim()) return 'The password starts or ends with a space.'
  return null
}

export async function setPassword(email: string, password: string) {
  const problem = describePasswordProblem(password)
  if (problem) throw new Error(problem)

  const account = await db.profile.findUnique({ where: { email }, select: { id: true } })
  if (!account) throw new Error(`There is no account with the email ${email}.`)

  return db.profile.update({
    where: { id: account.id },
    data: { password: hashPassword(password) },
    select: { email: true, role: true },
  })
}
