'use client'

import { useEffect, useState } from 'react'
import { Sparkles, X } from 'lucide-react'

export function DemoBanner() {
  const [hidden, setHidden] = useState(false)
  // persist dismissal
  useEffect(() => {
    if (typeof window !== 'undefined' && window.sessionStorage.getItem('fv_demo_banner_hidden') === '1') {
      setHidden(true)
    }
  }, [])
  if (hidden) return null
  return (
    <div className="bg-gradient-to-r from-violet-600/25 via-fuchsia-600/15 to-cyan-600/25 border-b border-violet-400/15 text-foreground">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center gap-2.5 text-sm">
        <Sparkles size={14} className="text-violet-300 flex-shrink-0" />
        <p className="flex-1 min-w-0 leading-relaxed">
          <span className="font-medium">Demo mode active.</span>{' '}
          <span className="text-muted-foreground hidden sm:inline">
            Purchases are simulated — no real money moves. See Setup Status for the production configuration.
          </span>
          <span className="text-muted-foreground sm:hidden">Purchases are simulated.</span>
        </p>
        <button
          aria-label="Dismiss"
          className="p-1.5 rounded-md hover:bg-white/10 transition flex items-center justify-center"
          onClick={() => {
            window.sessionStorage.setItem('fv_demo_banner_hidden', '1')
            setHidden(true)
          }}
        >
          <X size={14} />
        </button>
      </div>
    </div>
  )
}
