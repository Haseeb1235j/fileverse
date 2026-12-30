'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { CheckCircle2, RefreshCw, ArrowRight, AlertCircle } from 'lucide-react'
import { apiGet } from '@/lib/apiClient'
import { useMoments } from '@/lib/moments'
import type { Purchase } from '@/lib/types'

export function CheckoutSuccessPage({ navigate, query }: { navigate: (to: string) => void; query: Record<string, string> }) {
  const [status, setStatus] = useState<'processing' | 'success' | 'not-found'>('processing')
  const [attempts, setAttempts] = useState(0)
  const sessionId = query.session_id

  useEffect(() => {
    if (!sessionId) {
      setStatus('not-found')
      return
    }

    let cancelled = false
    const checkPurchase = async (attempt: number) => {
      if (cancelled) return
      try {
        const data = await apiGet<{ purchases: Purchase[] }>('/api/purchases')
        // Look for a purchase with this stripeSessionId
        const found = data.purchases.find((p) => p.stripeSessionId === sessionId)
        if (found && !cancelled) {
          setStatus('success')
          useMoments.getState().show({ kind: 'bought', title: 'It’s yours!', text: 'Your file is in your library, ready to download.', to: '/buyer' })
          return
        }
        // Not found yet — retry up to 10 times (10 seconds)
        if (attempt < 10 && !cancelled) {
          setTimeout(() => checkPurchase(attempt + 1), 1000)
          setAttempts(attempt + 1)
        } else if (!cancelled) {
          setStatus('not-found')
        }
      } catch {
        if (attempt < 10 && !cancelled) {
          setTimeout(() => checkPurchase(attempt + 1), 1000)
          setAttempts(attempt + 1)
        } else if (!cancelled) {
          setStatus('not-found')
        }
      }
    }
    checkPurchase(0)
    return () => { cancelled = true }
  }, [sessionId])

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-6 py-12">
      <Card className="glass-card p-8 max-w-md w-full text-center">
        {status === 'processing' && (
          <>
            <div className="w-16 h-16 mx-auto rounded-full bg-violet-500/20 flex items-center justify-center mb-4">
              <RefreshCw size={28} className="text-violet-300 animate-spin" />
            </div>
            <h1 className="text-xl font-bold mb-2">Payment received</h1>
            <p className="text-sm text-muted-foreground mb-4">
              We are finalizing your purchase. Please wait a few seconds...
            </p>
            <Badge variant="outline" className="text-xs">Checking... ({attempts}/10)</Badge>
          </>
        )}

        {status === 'success' && (
          <>
            <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/20 flex items-center justify-center mb-4">
              <CheckCircle2 size={28} className="text-emerald-400" />
            </div>
            <h1 className="text-xl font-bold mb-2">Payment successful!</h1>
            <p className="text-sm text-muted-foreground mb-6">
              Your purchase is complete. The product has been added to your library.
            </p>
            <div className="flex flex-col sm:flex-row gap-2 justify-center">
              <Button onClick={() => navigate('/buyer')} className="gap-1.5">
                Go to Library <ArrowRight size={14} />
              </Button>
              <Button variant="outline" onClick={() => navigate('/marketplace')}>
                Browse More
              </Button>
            </div>
          </>
        )}

        {status === 'not-found' && (
          <>
            <div className="w-16 h-16 mx-auto rounded-full bg-amber-500/20 flex items-center justify-center mb-4">
              <AlertCircle size={28} className="text-amber-400" />
            </div>
            <h1 className="text-xl font-bold mb-2">Payment received</h1>
            <p className="text-sm text-muted-foreground mb-6">
              Your payment was successful, but we are still processing your purchase.
              Please refresh this page in a few seconds, or check your library.
            </p>
            <div className="flex flex-col sm:flex-row gap-2 justify-center">
              <Button onClick={() => window.location.reload()} className="gap-1.5">
                <RefreshCw size={14} /> Refresh
              </Button>
              <Button variant="outline" onClick={() => navigate('/buyer')}>
                Check Library
              </Button>
            </div>
          </>
        )}
      </Card>
    </div>
  )
}
