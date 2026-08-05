// Cross-platform replacement for the old POSIX `cp -r` build steps.
// Copies static assets into the standalone output so `node .next/standalone/server.js` can serve them.
// Works on Windows, macOS, and Linux. Skips silently on Vercel (standalone dir not used there).
import { cpSync, existsSync } from 'node:fs'

if (existsSync('.next/standalone')) {
  cpSync('.next/static', '.next/standalone/.next/static', { recursive: true })
  if (existsSync('public')) {
    cpSync('public', '.next/standalone/public', { recursive: true })
  }
  console.log('[copy-standalone] static assets copied into .next/standalone')
} else {
  console.log('[copy-standalone] no standalone output — skipped')
}
