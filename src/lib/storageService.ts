// FileVerse — Storage Service
// Handles file uploads and downloads for both local (demo) and Supabase (production) modes.
//
// STORAGE_MODE=local  → base64 data URLs for covers, paid files on local disk (.storage/)
// STORAGE_MODE=supabase → Supabase Storage buckets for covers, previews, and paid files
//
// SECURITY: SUPABASE_SERVICE_ROLE_KEY is only used in this server-side file.
// It is NEVER exposed to client components.

import { createClient } from '@supabase/supabase-js'
import { FriendlyError } from './errors'
import { localFileExists, saveLocalFile } from './localStorage'

// ─── Configuration ───

const STORAGE_MODE = process.env.STORAGE_MODE || 'local'
const MAX_UPLOAD_MB = Number(process.env.MAX_UPLOAD_MB || 5)

const SUPABASE_URL = process.env.SUPABASE_URL || ''
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || ''

// Lazy-init Supabase client (only when STORAGE_MODE=supabase)
let supabaseClient: ReturnType<typeof createClient> | null = null

function getSupabase() {
  if (supabaseClient) return supabaseClient
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set when STORAGE_MODE=supabase')
  }
  supabaseClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  return supabaseClient
}

// ─── Types ───

export type StorageBucket = 'product-covers' | 'product-previews' | 'product-files' | 'avatars' | 'store-assets'

export interface UploadResult {
  url: string | null      // Public URL (for public buckets) or null (for private buckets)
  path: string            // Storage path within the bucket
  bucket: StorageBucket   // Which bucket was used
  fileName: string        // Original file name
  fileSize: number        // File size in bytes
  mimeType: string        // MIME type
}

export interface SignedDownloadResult {
  signedUrl: string
  expiresIn: number       // Seconds
  fileName: string
  fileSize: number | null
}

// ─── Validation ───

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const ALLOWED_FILE_TYPES = [
  'application/zip', 'application/x-zip-compressed',
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx (accepted by the Builder)
  'video/mp4', 'video/quicktime',
  'audio/mpeg', 'audio/wav', 'audio/ogg',
  'text/plain', 'text/markdown',
  'application/octet-stream', // Fallback for ZIPs that don't have proper MIME
]

export function validateFileType(mimeType: string, type: 'image' | 'file'): boolean {
  const allowed = type === 'image' ? ALLOWED_IMAGE_TYPES : ALLOWED_FILE_TYPES
  return allowed.includes(mimeType)
}

export function validateFileSize(fileSize: number, maxMB: number = MAX_UPLOAD_MB): boolean {
  return fileSize <= maxMB * 1024 * 1024
}

// ─── Upload helpers ───

/**
 * Upload a product cover image.
 * - Supabase mode: uploads to `product-covers` bucket (public), returns public URL.
 * - Local mode: returns base64 data URL (stored in DB).
 */
export async function uploadProductCover(
  file: Buffer,
  fileName: string,
  mimeType: string,
  productId: string,
): Promise<UploadResult> {
  const fileSize = file.length
  if (!validateFileType(mimeType, 'image')) {
    throw new Error(`Invalid file type: ${mimeType}. Allowed: JPG, PNG, WEBP, GIF.`)
  }
  if (!validateFileSize(fileSize, 5)) {
    throw new Error(`File too large: ${(fileSize / 1024 / 1024).toFixed(1)}MB. Max: 5MB.`)
  }

  if (STORAGE_MODE === 'supabase') {
    const supabase = getSupabase()
    const ext = fileName.split('.').pop() || 'jpg'
    const path = `${productId}/cover-${Date.now()}.${ext}`
    const { error } = await supabase.storage
      .from('product-covers')
      .upload(path, file, { contentType: mimeType, upsert: true })
    if (error) throw new Error(`Supabase upload failed: ${error.message}`)

    const { data: urlData } = supabase.storage.from('product-covers').getPublicUrl(path)
    return {
      url: urlData.publicUrl,
      path,
      bucket: 'product-covers',
      fileName,
      fileSize,
      mimeType,
    }
  }

  // Local/demo mode: return base64 data URL
  const base64 = `data:${mimeType};base64,${file.toString('base64')}`
  return {
    url: base64,
    path: `local:${productId}/cover-${Date.now()}`,
    bucket: 'product-covers',
    fileName,
    fileSize,
    mimeType,
  }
}

/**
 * Upload a preview file (image, text, PDF, etc.).
 * - Supabase mode: uploads to `product-previews` bucket (public).
 * - Local mode: returns base64 data URL for images, or simulated path for other files.
 */
export async function uploadProductPreview(
  file: Buffer,
  fileName: string,
  mimeType: string,
  productId: string,
): Promise<UploadResult> {
  const fileSize = file.length
  const isImage = mimeType.startsWith('image/')

  if (isImage && !validateFileType(mimeType, 'image')) {
    throw new Error(`Invalid image type: ${mimeType}.`)
  }
  if (!validateFileSize(fileSize, 10)) {
    throw new Error(`File too large: ${(fileSize / 1024 / 1024).toFixed(1)}MB. Max: 10MB.`)
  }

  if (STORAGE_MODE === 'supabase') {
    const supabase = getSupabase()
    const ext = fileName.split('.').pop() || 'bin'
    const path = `${productId}/preview-${Date.now()}.${ext}`
    const { error } = await supabase.storage
      .from('product-previews')
      .upload(path, file, { contentType: mimeType, upsert: true })
    if (error) throw new Error(`Supabase upload failed: ${error.message}`)

    const { data: urlData } = supabase.storage.from('product-previews').getPublicUrl(path)
    return {
      url: urlData.publicUrl,
      path,
      bucket: 'product-previews',
      fileName,
      fileSize,
      mimeType,
    }
  }

  // Local/demo mode
  if (isImage) {
    const base64 = `data:${mimeType};base64,${file.toString('base64')}`
    return { url: base64, path: `local:${productId}/preview-${Date.now()}`, bucket: 'product-previews', fileName, fileSize, mimeType }
  }
  return { url: null, path: `local:${productId}/preview-${Date.now()}`, bucket: 'product-previews', fileName, fileSize, mimeType }
}

/**
 * Upload a paid product file.
 * - Supabase mode: uploads to `product-files` bucket (PRIVATE — no public URL).
 * - Local mode: writes the file under .storage/ (development only).
 *
 * SECURITY: This function NEVER returns a public URL for paid files.
 * Downloads must go through createSignedDownloadUrl() after purchase verification.
 */
export async function uploadPaidProductFile(
  file: Buffer,
  fileName: string,
  mimeType: string,
  productId: string,
): Promise<UploadResult> {
  const fileSize = file.length
  if (!validateFileType(mimeType || 'application/octet-stream', 'file')) {
    throw new FriendlyError('INVALID_FILE_TYPE', `File type ${mimeType} is not allowed.`, 400)
  }
  if (!validateFileSize(fileSize, 100)) {
    throw new FriendlyError('FILE_TOO_LARGE', `File too large: ${(fileSize / 1024 / 1024).toFixed(1)}MB. Max: 100MB.`, 400)
  }

  if (STORAGE_MODE === 'supabase') {
    const supabase = getSupabase()
    const ext = fileName.split('.').pop() || 'zip'
    const path = `${productId}/paid-${Date.now()}.${ext}`
    const { error } = await supabase.storage
      .from('product-files')
      .upload(path, file, { contentType: mimeType, upsert: true })
    if (error) throw new Error(`Supabase upload failed: ${error.message}`)

    // Return path only — NO public URL for paid files
    return {
      url: null,           // ← Intentionally null. Paid files are private.
      path,
      bucket: 'product-files',
      fileName,
      fileSize,
      mimeType,
    }
  }

  // Local mode: keep the real file on disk so the download works end to end.
  // Serverless hosts have no lasting disk, so refuse rather than lose the file.
  if (process.env.VERCEL) {
    throw new FriendlyError('STORAGE_NOT_CONFIGURED', 'File storage is not set up on this site yet, so files cannot be uploaded.', 503)
  }
  const ext = (fileName.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin'
  const path = `local:${productId}/paid-${Date.now()}.${ext}`
  await saveLocalFile(path, file)
  return {
    url: null,
    path,
    bucket: 'product-files',
    fileName,
    fileSize,
    mimeType,
  }
}

// ─── Path ownership ───
// Every upload lives under the uploading seller's id. Saving a product checks
// this, so nobody can attach another seller's private file to their listing.

export function sellerUploadFolder(sellerId: string, productId: string): string {
  const safe = productId.replace(/[^a-zA-Z0-9_-]/g, '') || 'product'
  return `${sellerId}/${safe}`
}

export function isPathOwnedBySeller(filePath: string, sellerId: string): boolean {
  const path = filePath.replace(/^local:/, '')
  return path.startsWith(`${sellerId}/`) && !path.split('/').includes('..')
}

/** True when a paid file can really be delivered to a buyer. */
export async function isPaidFileAvailable(filePath: string | null): Promise<boolean> {
  if (!filePath) return false
  if (STORAGE_MODE === 'supabase') return !filePath.startsWith('local:') && !filePath.startsWith('/')
  return localFileExists(filePath)
}

// ─── Direct-to-Supabase uploads (signed upload URLs) ───
// Serverless platforms cap request bodies (~4.5MB on Vercel), so large files
// must go straight from the browser to Supabase. The server only issues a
// short-lived signed UPLOAD url after validating the seller + file metadata.

export interface SignedUploadResult {
  uploadUrl: string        // PUT the raw file body here
  path: string             // store this in the DB
  bucket: StorageBucket
  publicUrl: string | null // public buckets only; null for product-files
}

export async function createSignedUploadUrl(
  bucket: StorageBucket,
  path: string,
): Promise<SignedUploadResult> {
  const supabase = getSupabase()
  const { data, error } = await supabase.storage.from(bucket).createSignedUploadUrl(path)
  if (error || !data?.signedUrl) {
    throw new Error(`Failed to create signed upload URL: ${error?.message || 'Unknown error'}`)
  }
  const isPrivate = bucket === 'product-files'
  const publicUrl = isPrivate
    ? null
    : supabase.storage.from(bucket).getPublicUrl(data.path).data.publicUrl
  return { uploadUrl: data.signedUrl, path: data.path, bucket, publicUrl }
}

/**
 * Create a signed download URL for a paid file.
 * Only callable after purchase verification.
 * URL expires in 60 seconds.
 *
 * SECURITY: This is the ONLY way to get a download URL for paid files.
 */
export async function createSignedDownloadUrl(
  filePath: string,
  bucket: StorageBucket = 'product-files',
  expiresIn: number = 60,
): Promise<SignedDownloadResult> {
  if (STORAGE_MODE === 'supabase') {
    const supabase = getSupabase()
    // Remove bucket prefix if present (e.g. "product-files/path" → "path")
    const cleanPath = filePath.startsWith(`${bucket}/`) ? filePath.slice(bucket.length + 1) : filePath

    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUrl(cleanPath, expiresIn)

    if (error || !data?.signedUrl) {
      throw new Error(`Failed to create signed URL: ${error?.message || 'Unknown error'}`)
    }

    return {
      signedUrl: data.signedUrl,
      expiresIn,
      fileName: cleanPath.split('/').pop() || 'download',
      fileSize: null,
    }
  }

  // Local files are streamed by GET /api/purchases/[id]/download instead.
  throw new Error('Signed URLs are only available when STORAGE_MODE=supabase')
}

/**
 * Delete a stored file.
 */
export async function deleteStoredFile(filePath: string, bucket: StorageBucket): Promise<void> {
  if (STORAGE_MODE === 'supabase') {
    const supabase = getSupabase()
    const cleanPath = filePath.startsWith(`${bucket}/`) ? filePath.slice(bucket.length + 1) : filePath
    const { error } = await supabase.storage.from(bucket).remove([cleanPath])
    if (error) console.error(`[Storage] Failed to delete ${filePath}:`, error.message)
  }
  // Local mode: no-op (base64 is in DB, removed when DB row is updated)
}

/**
 * Check if storage is properly configured.
 */
export function isStorageConfigured(): boolean {
  if (STORAGE_MODE === 'local') return true
  return !!(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY)
}

/**
 * Get storage mode for health check / UI display.
 */
export function getStorageMode(): string {
  return STORAGE_MODE
}
