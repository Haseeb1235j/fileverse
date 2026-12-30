import { PrismaClient } from '@prisma/client'
import { describe, expect, it } from 'vitest'
import { describeDatabaseConfigProblem } from '@/lib/databaseConfig'
import { errorResponse, FriendlyError } from '@/lib/errors'

describe('describeDatabaseConfigProblem', () => {
  const local = 'postgresql://postgres:secret@localhost:5432/app'

  it('names the mistake that left the hosted site empty', () => {
    expect(describeDatabaseConfigProblem(local, true)).toContain('points at localhost')
    expect(describeDatabaseConfigProblem(local, false)).toBeNull()
  })

  it('covers missing and wrong URLs without repeating them', () => {
    expect(describeDatabaseConfigProblem(undefined, true)).toContain('not set')
    expect(describeDatabaseConfigProblem('file:./dev.db', true)).toContain('must start with postgresql://')
    expect(describeDatabaseConfigProblem(local, true)).not.toContain('secret')
    expect(describeDatabaseConfigProblem('postgresql://user:secret@db.example.test/app', true)).toBeNull()
  })
})

describe('errorResponse', () => {
  it('reports an unreachable database as 503 without leaking the host', async () => {
    const offline = new PrismaClient({ datasourceUrl: 'postgresql://user:secret@127.0.0.1:1/app' })
    const error = await offline.product.findMany().catch((e: unknown) => e)
    const res = errorResponse(error)
    const text = await res.text()

    expect(res.status).toBe(503)
    expect(JSON.parse(text).code).toBe('DATABASE_UNAVAILABLE')
    expect(text).not.toContain('127.0.0.1')
  })

  it('passes friendly errors through', async () => {
    const res = errorResponse(new FriendlyError('NOT_FOUND', 'Product not found.', 404))
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ error: 'Product not found.', code: 'NOT_FOUND' })
  })
})
