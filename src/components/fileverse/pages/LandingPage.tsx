'use client'

import { useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ErrorState, ProductCard, ProductCardSkeleton } from '@/components/fileverse/shared'
import { WorldTour } from '@/components/fileverse/WorldTour'
import { useAuth } from '@/components/providers/AuthProvider'
import { apiGet } from '@/lib/apiClient'
import type { Product } from '@/lib/types'

export function LandingPage({ navigate }: { navigate: (to: string) => void }) {
  const { profile } = useAuth()
  const [featured, setFeatured] = useState<Product[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const loadFeatured = () => {
    setFeatured(null)
    setError(null)
    apiGet<{ products: Product[] }>('/api/products/featured')
      .then((d) => setFeatured(d.products))
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load products.'))
  }

  useEffect(loadFeatured, [])

  const openStore = (storeName: string) => {
    if (profile) navigate('/seller')
    else navigate(storeName ? `/signup?store=${encodeURIComponent(storeName)}` : '/signup?store=')
  }

  return (
    <>
      {/* Pulled up so the sky continues behind the floating menu bar */}
      <div className="-mt-[76px]">
        <WorldTour onOpenStore={openStore} />
      </div>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-20">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <h2 className="text-3xl sm:text-5xl">On the shelves now</h2>
          <Button variant="outline" size="lg" onClick={() => navigate('/marketplace')}>
            Browse all files <ArrowRight />
          </Button>
        </div>
        {error ? (
          <ErrorState message={error} onRetry={loadFeatured} />
        ) : featured?.length === 0 ? (
          <p className="text-muted-foreground text-center py-12">No featured products yet.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {featured
              ? featured.slice(0, 4).map((p) => <ProductCard key={p.id} product={p} onClick={() => navigate(`/product/${p.slug}`)} />)
              : Array.from({ length: 4 }, (_, i) => <ProductCardSkeleton key={i} />)}
          </div>
        )}
      </section>
    </>
  )
}
