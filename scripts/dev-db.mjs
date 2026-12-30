// FileVerse — local PostgreSQL for development, no Docker or system install needed.
//
// Usage: npm run db:start      (keep it running, press Ctrl+C to stop)
//
// Data is kept in .data/postgres. Delete that folder to start from scratch.
import EmbeddedPostgres from 'embedded-postgres'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'

const PORT = Number(process.env.DEV_DB_PORT || 5433)
const DATABASE = 'fileverse'
const databaseDir = resolve('.data/postgres')

const pg = new EmbeddedPostgres({
  databaseDir,
  port: PORT,
  user: 'postgres',
  password: 'postgres',
  persistent: true,
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
  onLog: () => {},
  onError: (message) => console.error(message),
})

async function databaseExists() {
  const client = pg.getPgClient()
  await client.connect()
  try {
    const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [DATABASE])
    return rowCount > 0
  } finally {
    await client.end()
  }
}

if (!existsSync(join(databaseDir, 'PG_VERSION'))) {
  console.log('Creating a local PostgreSQL cluster in .data/postgres ...')
  await pg.initialise()
}
await pg.start()
if (!(await databaseExists())) await pg.createDatabase(DATABASE)

console.log(`PostgreSQL is ready on localhost:${PORT} (database "${DATABASE}").`)
console.log('Press Ctrl+C to stop.')

let stopping = false
async function stop() {
  if (stopping) return
  stopping = true
  await pg.stop()
  process.exit(0)
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)

// Keep the process (and so the database) alive.
setInterval(() => {}, 1 << 30)
