'use client'

import { useEffect } from 'react'

// Registers the service worker in production only — in dev it would fight
// with HMR and serve stale chunks.
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return
    if (!('serviceWorker' in navigator)) return
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('[PWA] Service worker registration failed:', err)
    })
  }, [])
  return null
}
