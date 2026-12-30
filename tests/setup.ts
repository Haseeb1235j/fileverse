import { afterAll, beforeEach, vi } from 'vitest'
import { db } from '@/lib/db'
import { cookieJar } from './cookie-jar'

// Route handlers read the session through next/headers, which only works inside
// Next.js. This stands in for the browser's cookie jar.
vi.mock('next/headers', async () => {
  const { cookieJar } = await import('./cookie-jar')
  return {
    cookies: async () => ({
      get: (name: string) => (cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined),
      set: (name: string, value: string) => void cookieJar.set(name, value),
      delete: (name: string) => void cookieJar.delete(name),
    }),
  }
})

beforeEach(() => {
  cookieJar.clear()
  // Handlers log every 5xx. Some tests cause one on purpose.
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterAll(() => db.$disconnect())
