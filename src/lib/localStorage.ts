// FileVerse — paid files on local disk, for development only (STORAGE_MODE=local).
// SERVER ONLY. Nothing here is served publicly: files are streamed by
// GET /api/purchases/[id]/download after the purchase has been verified.

import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'

function storageRoot(): string {
  if (process.env.LOCAL_STORAGE_DIR) return path.resolve(/* turbopackIgnore: true */ process.env.LOCAL_STORAGE_DIR)
  // `npm start` runs from .next/standalone; use the project folder either way.
  const cwd = process.cwd()
  const standalone = path.join('.next', 'standalone')
  const base = cwd.endsWith(standalone) ? cwd.slice(0, -standalone.length) : cwd
  return path.join(/* turbopackIgnore: true */ base, '.storage')
}

function resolveLocalPath(filePath: string): string {
  const root = storageRoot()
  const full = path.resolve(/* turbopackIgnore: true */ root, filePath.replace(/^local:/, ''))
  if (!full.startsWith(root + path.sep)) throw new Error('Invalid storage path')
  return full
}

export async function saveLocalFile(filePath: string, data: Buffer): Promise<void> {
  const full = resolveLocalPath(filePath)
  await mkdir(path.dirname(full), { recursive: true })
  await writeFile(full, data)
}

export async function readLocalFile(filePath: string): Promise<Buffer> {
  return readFile(resolveLocalPath(filePath))
}

export async function localFileExists(filePath: string): Promise<boolean> {
  if (!filePath.startsWith('local:')) return false
  try {
    return (await stat(resolveLocalPath(filePath))).isFile()
  } catch {
    return false
  }
}
