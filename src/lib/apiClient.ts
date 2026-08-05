// FileVerse — client-side API helpers

export async function api<T = unknown>(
  path: string,
  opts: RequestInit = {},
): Promise<T> {
  const res = await fetch(path, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
    },
    credentials: 'include',
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const msg = (data && (data.error || data.message)) || `Request failed (${res.status})`
    const err = new Error(msg) as Error & { code?: string; status?: number }
    err.code = data?.code
    err.status = res.status
    throw err
  }
  return data as T
}

// ── GET response cache ──
// The database round trip can be slow (remote Postgres). Successful GET
// responses are cached briefly so navigating back and forth re-renders
// instantly instead of showing skeletons again. Any mutation (POST/PATCH/
// DELETE) clears the whole cache, and auth changes must call clearApiCache()
// so one user's data is never shown to another.
const GET_CACHE_TTL_MS = 20_000
const getCache = new Map<string, { data: unknown; at: number }>()
const inflight = new Map<string, Promise<unknown>>()

export function clearApiCache() {
  getCache.clear()
  inflight.clear()
}

export const apiGet = <T = unknown>(path: string): Promise<T> => {
  const hit = getCache.get(path)
  if (hit && Date.now() - hit.at < GET_CACHE_TTL_MS) {
    return Promise.resolve(hit.data as T)
  }
  // De-duplicate concurrent requests for the same path
  const pending = inflight.get(path)
  if (pending) return pending as Promise<T>
  const p = api<T>(path, { method: 'GET' })
    .then((data) => {
      getCache.set(path, { data, at: Date.now() })
      return data
    })
    .finally(() => inflight.delete(path))
  inflight.set(path, p)
  return p
}

const afterMutation = <T,>(p: Promise<T>): Promise<T> =>
  p.then((data) => {
    clearApiCache()
    return data
  })

export const apiPost = <T = unknown>(path: string, body?: unknown) =>
  afterMutation(api<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined }))
export const apiPatch = <T = unknown>(path: string, body?: unknown) =>
  afterMutation(api<T>(path, { method: 'PATCH', body: body ? JSON.stringify(body) : undefined }))
export const apiDelete = <T = unknown>(path: string) =>
  afterMutation(api<T>(path, { method: 'DELETE' }))

export function parseTags(s: string | null | undefined): string[] {
  if (!s) return []
  try {
    const v = JSON.parse(s)
    return Array.isArray(v) ? v.map(String) : []
  } catch {
    return []
  }
}

export function parseSocialLinks(s: string | null | undefined): Record<string, string> {
  if (!s) return {}
  try {
    return JSON.parse(s) as Record<string, string>
  } catch {
    return {}
  }
}
