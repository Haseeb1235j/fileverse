'use client'

import { useEffect, useState } from 'react'
import { apiGet } from './apiClient'

// The menu and the footer both need it, so they share one request.
let request: Promise<string | null> | null = null

function loadPath(): Promise<string | null> {
  request ??= apiGet<{ store: { storeSlug: string } | null }>('/api/featured-store')
    .then(({ store }) => (store ? `/store/${store.storeSlug}` : null))
    .catch(() => {
      request = null // try again the next time a page asks
      return null
    })
  return request
}

/** Path of the featured store, or null while loading or when there is none. */
export function useFeaturedStorePath(): string | null {
  const [path, setPath] = useState<string | null>(null)
  useEffect(() => {
    let active = true
    loadPath().then((value) => { if (active) setPath(value) })
    return () => { active = false }
  }, [])
  return path
}
