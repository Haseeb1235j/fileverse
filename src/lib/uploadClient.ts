// FileVerse — client-side upload helper.
//
// Supabase mode: asks the server for a signed upload URL, then PUTs the file
//   DIRECTLY to Supabase Storage (no serverless body-size limits).
// Local mode: falls back to the legacy FormData relay routes (base64/demo).
//
// SECURITY: paid files never get a public URL — only { path } is returned,
// and downloads go through the purchase-verified signed-URL endpoint.

export type UploadKind = 'cover' | 'preview' | 'paid'

export interface UploadedAsset {
  url: string | null      // public URL (covers/previews) or null (paid files)
  path: string
  bucket: string
  fileName: string
  fileSize: number
  mimeType: string
}

const LEGACY_ROUTES: Record<UploadKind, string> = {
  cover: '/api/storage/upload-cover',
  preview: '/api/storage/upload-preview',
  paid: '/api/storage/upload-paid-file',
}

export async function uploadProductAsset(
  kind: UploadKind,
  file: File,
  productId: string,
): Promise<UploadedAsset> {
  // 1. Ask the server how to upload (and validate metadata server-side)
  const res = await fetch('/api/storage/create-upload-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ kind, productId, fileName: file.name, mimeType: file.type, fileSize: file.size }),
  })
  const plan = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(plan.error || 'Upload not allowed')

  // 2a. Local/demo mode — legacy FormData relay
  if (plan.mode === 'local') {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('productId', productId)
    const r = await fetch(LEGACY_ROUTES[kind], { method: 'POST', body: formData, credentials: 'include' })
    const data = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(data.error || 'Upload failed')
    return {
      url: data.url ?? null,
      path: data.path,
      bucket: data.bucket,
      fileName: data.fileName ?? file.name,
      fileSize: data.fileSize ?? file.size,
      mimeType: data.mimeType ?? file.type,
    }
  }

  // 2b. Supabase mode — PUT the raw file straight to storage
  const put = await fetch(plan.uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
    body: file,
  })
  if (!put.ok) {
    const detail = await put.text().catch(() => '')
    throw new Error(`Storage upload failed (${put.status}). ${detail.slice(0, 120)}`)
  }
  return {
    url: plan.publicUrl ?? null,
    path: plan.path,
    bucket: plan.bucket,
    fileName: file.name,
    fileSize: file.size,
    mimeType: file.type,
  }
}
