'use client'

import { useEffect, useState, useCallback } from 'react'

export interface RouteState {
  path: string
  params: Record<string, string>
  query: Record<string, string>
  hash: string
}

function parseHash(): RouteState {
  const raw = window.location.hash.replace(/^#/, '') || '/'
  const [pathPart, queryPart] = raw.split('?')
  const path = pathPart || '/'
  const query: Record<string, string> = {}
  if (queryPart) {
    for (const kv of queryPart.split('&')) {
      const [k, v] = kv.split('=')
      if (k) query[decodeURIComponent(k)] = decodeURIComponent(v || '')
    }
  }
  return { path, params: {}, query, hash: raw }
}

export function useRouter() {
  // CRITICAL: Always initialize to '/' on BOTH server and client to avoid
  // React hydration errors. The actual hash is read in useEffect below,
  // which runs only on the client after hydration completes.
  const [route, setRoute] = useState<RouteState>({ path: '/', params: {}, query: {}, hash: '/' })

  useEffect(() => {
    const sync = () => setRoute(parseHash())
    sync() // read actual hash on mount
    window.addEventListener('hashchange', sync)
    if (!window.location.hash) window.location.hash = '#/'
    return () => window.removeEventListener('hashchange', sync)
  }, [])

  const navigate = useCallback((to: string) => {
    if (!to.startsWith('#')) to = `#${to.startsWith('/') ? '' : '/'}${to}`
    window.location.hash = to
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])

  return { route, navigate }
}

// Route matcher — returns matching handler key + extracted params
export function matchRoute(path: string): { name: string; params: Record<string, string> } {
  const segments = path.split('/').filter(Boolean)
  if (segments.length === 0) return { name: 'landing', params: {} }
  const [head, ...rest] = segments

  if (head === 'marketplace') return { name: 'marketplace', params: {} }
  if (head === 'product' && rest[0]) return { name: 'product', params: { id: rest[0] } }
  if (head === 'store' && rest[0]) return { name: 'store', params: { slug: rest[0] } }
  if (head === 'seller' && rest[0]) return { name: 'store', params: { slug: rest[0] } }
  if (head === 'buyer') return { name: 'buyer', params: {} }
  if (head === 'library') return { name: 'buyer', params: {} }
  if (head === 'seller' && rest.length === 0) return { name: 'seller', params: {} }
  if (head === 'seller' && rest[0] === 'growth') return { name: 'seller-growth', params: {} }
  if (head === 'admin') return { name: 'admin', params: {} }
  if (head === 'profile') return { name: 'profile', params: {} }
  if (head === 'setup-status') return { name: 'setup-status', params: {} }
  if (head === 'signin' || head === 'login') return { name: 'signin', params: {} }
  if (head === 'signup') return { name: 'signup', params: {} }
  if (head === 'reset-password') return { name: 'reset-password', params: {} }
  if (head === 'checkout' && rest[0] === 'success') return { name: 'checkout-success', params: {} }
  if (head === 'terms') return { name: 'terms', params: {} }
  if (head === 'privacy') return { name: 'privacy', params: {} }
  if (head === 'refund-policy') return { name: 'refund-policy', params: {} }
  if (head === 'content-policy') return { name: 'content-policy', params: {} }

  return { name: 'not-found', params: {} }
}
