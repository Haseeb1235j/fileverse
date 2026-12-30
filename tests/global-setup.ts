// Gives the tests a real PostgreSQL database and a temporary storage folder.
//
// By default it starts its own PostgreSQL in a temporary folder and deletes it
// afterwards. Set TEST_DATABASE_URL to use a server that is already
// running, which is faster (CI does this). Either way the tests work in a new
// schema, so they never touch your development data.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer, type AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PrismaClient } from '@prisma/client'
import EmbeddedPostgres from 'embedded-postgres'
import { isLocalDatabaseUrl } from '../src/lib/databaseConfig'

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo
      server.close(() => resolve(port))
    })
  })
}

async function startPostgres(databaseDir: string) {
  const port = await freePort()
  const pg = new EmbeddedPostgres({
    databaseDir,
    port,
    user: 'postgres',
    password: 'postgres',
    persistent: false,
    initdbFlags: ['--encoding=UTF8', '--locale=C', '--no-sync'], // throwaway data, so skip the slow disk sync
    onLog: () => {},
    onError: () => {},
  })
  await pg.initialise()
  await pg.start()
  await pg.createDatabase('fileverse_test')
  return { pg, url: `postgresql://postgres:postgres@localhost:${port}/fileverse_test` }
}

export default async function setup() {
  const workDir = mkdtempSync(join(tmpdir(), 'fileverse-test-'))
  let baseUrl = process.env.TEST_DATABASE_URL
  let pg: EmbeddedPostgres | undefined

  if (baseUrl) {
    if (!isLocalDatabaseUrl(baseUrl)) throw new Error('TEST_DATABASE_URL must point at a local database.')
  } else {
    const started = await startPostgres(join(workDir, 'postgres'))
    pg = started.pg
    baseUrl = started.url
  }

  const schema = `test_${Date.now()}`
  const url = new URL(baseUrl)
  url.searchParams.set('schema', schema)

  // Set before the test workers start, so they inherit these and not your .env.
  Object.assign(process.env, {
    DATABASE_URL: url.toString(),
    SESSION_SECRET: 'only-for-tests',
    PAYMENT_MODE: 'demo',
    STORAGE_MODE: 'local',
    LOCAL_STORAGE_DIR: join(workDir, 'storage'),
    RAZORPAY_WEBHOOK_SECRET: 'only-for-tests',
    ADMIN_EMAIL: '',
    ADMIN_PASSWORD: '',
    VERCEL: '',
  })

  execFileSync(process.execPath, ['node_modules/prisma/build/index.js', 'db', 'push', '--skip-generate'], { stdio: 'pipe' })

  return async () => {
    if (pg) {
      await pg.stop()
    } else {
      const db = new PrismaClient()
      await db.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`)
      await db.$disconnect()
    }
    rmSync(workDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
}
