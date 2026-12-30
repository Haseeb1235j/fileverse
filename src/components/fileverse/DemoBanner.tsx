'use client'

import { useEffect, useState } from 'react'
import { X } from 'lucide-react'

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
    <div className="bg-[#0d2c44] text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center gap-2.5 text-sm">
        <p className="flex-1 min-w-0 leading-relaxed">
          <span className="font-medium">This is a demo store.</span>{' '}
          <span className="hidden sm:inline">
            You can try buying and downloading. No real money moves.
          </span>
          <span className="sm:hidden">No real money moves.</span>
        </p>
        <button
          aria-label="Dismiss"
          className="p-1.5 rounded-md hover:bg-foreground/10 transition flex items-center justify-center"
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
