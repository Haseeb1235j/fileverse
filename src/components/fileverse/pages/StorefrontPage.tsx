'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { useToast } from '@/hooks/use-toast'
import { ProductCard, ProductCardSkeleton, Stars, EmptyState, ErrorState } from '@/components/fileverse/shared'
import { apiGet, parseSocialLinks } from '@/lib/apiClient'
import { getCategoryName } from '@/lib/categories'
import type { Product, SellerProfile } from '@/lib/types'
import {
  ShieldCheck, MapPin, Mail, Share2, Search, Package, Twitter, Globe, Instagram, Youtube, Megaphone,
} from 'lucide-react'

const SOCIAL_ICONS: Record<string, React.ReactNode> = {
  twitter: <Twitter size={13} />,
  website: <Globe size={13} />,
  instagram: <Instagram size={13} />,
  youtube: <Youtube size={13} />,
}

export function StorefrontPage({ slug, navigate }: { slug: string; navigate: (to: string) => void }) {
  const [seller, setSeller] = useState<(SellerProfile & { storefront?: { announcement?: string | null } }) | null>(null)
  const [products, setProducts] = useState<Product[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [category, setCategory] = useState('all')
  const [sort, setSort] = useState<'newest' | 'popular' | 'price_asc' | 'price_desc'>('newest')
  const { toast } = useToast()

  useEffect(() => {
    setError(null)
    setProducts(null)
    apiGet<{ seller: SellerProfile & { storefront?: { announcement?: string | null } }; products: Product[]; contactAvailable: boolean }>(`/api/sellers/${slug}`)
      .then((d) => {
        setSeller(d.seller)
        setProducts(d.products)
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : 'Store not found')
      })
  }, [slug])

  const filtered = (products || []).filter((p) => {
    const text = q.toLowerCase()
    const match = !text || p.title.toLowerCase().includes(text) || (p.shortDescription || '').toLowerCase().includes(text)
    const cat = category === 'all' || p.category === category
    return match && cat
  })

  const sorted = [...filtered].sort((a, b) => {
    switch (sort) {
      case 'popular': return b.salesCount - a.salesCount
      case 'price_asc': return a.price - b.price
      case 'price_desc': return b.price - a.price
      default: return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    }
  })

  const categories = Array.from(new Set((products || []).map((p) => p.category).filter(Boolean))) as string[]
  const social = parseSocialLinks(seller?.socialLinks)

  if (error) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16">
        <ErrorState message={error} onRetry={() => navigate('/marketplace')} />
      </div>
    )
  }

  if (!seller || !products) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="fv-skeleton h-48 rounded-xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => <ProductCardSkeleton key={i} />)}
        </div>
      </div>
    )
  }

  return (
    <div>
      {/* Hero banner — full gradient with store info overlaid on top.
          This eliminates the jarring banner→content transition by making
          the banner itself the store header. */}
      <div
        className="relative overflow-hidden"
        style={{ background: seller.bannerGradient || 'linear-gradient(135deg,#6d28d9,#0891b2)' }}
      >
        {/* Dark overlay for text readability */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/40 to-background" />
        <div className="absolute inset-0 grid-bg opacity-15" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-16 sm:pt-14 sm:pb-20 relative">
          {/* Top row: avatar + name/description + action buttons — all inside the banner */}
          <div className="flex flex-col sm:flex-row sm:items-start gap-5 sm:gap-6">
            {/* Avatar — sits inside the banner, no overlap hack */}
            <div
              className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl flex items-center justify-center text-3xl font-bold text-white shadow-2xl ring-1 ring-white/20 flex-shrink-0"
              style={{ background: seller.bannerGradient || 'linear-gradient(135deg,#7c3aed,#0891b2)' }}
            >
              {seller.storeName.charAt(0)}
            </div>

            {/* Name + description */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white drop-shadow-sm">{seller.storeName}</h1>
                {seller.verificationStatus === 'verified' && (
                  <Badge className="bg-cyan-500/25 text-cyan-100 border border-cyan-300/30 gap-1 backdrop-blur-sm">
                    <ShieldCheck size={12} /> Verified
                  </Badge>
                )}
                {seller.sellerStatus === 'suspended' && (
                  <Badge variant="destructive">Suspended</Badge>
                )}
              </div>
              <p className="text-white/80 mt-2 max-w-2xl leading-relaxed text-sm sm:text-base">{seller.storeDescription}</p>

              {/* Stats — inline, white text on the gradient */}
              <div className="flex items-center gap-5 mt-3 text-xs text-white/70 flex-wrap">
                <span className="flex items-center gap-1.5">
                  <Stars rating={seller.rating} />
                  <span className="font-medium text-white/90">{seller.rating.toFixed(1)}</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <Package size={12} /> {seller.totalSales} sales
                </span>
                <span className="flex items-center gap-1.5">
                  <Package size={12} /> {products.length} products
                </span>
                {seller.country && (
                  <span className="flex items-center gap-1.5">
                    <MapPin size={12} /> {seller.country}
                  </span>
                )}
              </div>
            </div>

            {/* Action buttons — right-aligned, consistent sizing */}
            <div className="flex gap-2 flex-shrink-0">
              <Button
                variant="secondary"
                size="sm"
                className="gap-1.5 bg-white/15 text-white border border-white/25 hover:bg-white/25 backdrop-blur-sm"
                onClick={() => {
                  navigator.clipboard?.writeText(window.location.href)
                  toast({ title: 'Store link copied' })
                }}
              >
                <Share2 size={14} /> Share
              </Button>
              {seller.contactEmail ? (
                <Button
                  size="sm"
                  className="gap-1.5 bg-white text-black hover:bg-white/90 font-medium"
                  onClick={() => { window.location.href = `mailto:${seller.contactEmail}` }}
                >
                  <Mail size={14} /> Contact
                </Button>
              ) : (
                <Button size="sm" variant="outline" disabled className="gap-1.5 border-white/25 text-white/50">
                  <Mail size={14} /> Unavailable
                </Button>
              )}
            </div>
          </div>

          {/* Announcement — inside the banner, as a translucent bar */}
          {seller.storefront?.announcement && (
            <div className="mt-6 flex items-start gap-3 bg-black/25 backdrop-blur-sm rounded-xl p-3.5 border border-white/10 max-w-3xl">
              <div className="w-8 h-8 rounded-lg bg-amber-400/20 flex items-center justify-center flex-shrink-0">
                <Megaphone size={15} className="text-amber-200" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold text-amber-200/90 uppercase tracking-wider mb-0.5">Announcement</p>
                <p className="text-sm text-white/90 leading-relaxed">{seller.storefront.announcement}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {/* Social links — pill buttons, below the banner */}
        {Object.keys(social).length > 0 && (
          <div className="flex items-center gap-2 mt-5 flex-wrap">
            <span className="text-xs text-muted-foreground font-medium">Follow</span>
            {Object.entries(social).map(([k, v]) => (
              <a
                key={k}
                href={v}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-border bg-white/5 hover:bg-white/10 hover:border-primary/40 text-xs text-foreground/80 transition"
              >
                {SOCIAL_ICONS[k] || <Globe size={13} />}
                <span className="capitalize">{k}</span>
              </a>
            ))}
          </div>
        )}

        {/* Filters — aligned, consistent heights */}
        <div className="flex flex-col sm:flex-row gap-2 mt-8 mb-5">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search within this store…"
              className="pl-9 glass h-10"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-md border border-border bg-background px-3 h-10 text-sm min-w-[140px]"
          >
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{getCategoryName(c)}</option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as 'newest' | 'popular' | 'price_asc' | 'price_desc')}
            className="rounded-md border border-border bg-background px-3 h-10 text-sm min-w-[120px]"
          >
            <option value="newest">Newest</option>
            <option value="popular">Most popular</option>
            <option value="price_asc">Price ↑</option>
            <option value="price_desc">Price ↓</option>
          </select>
        </div>

        {/* Product count */}
        <div className="flex items-center justify-between mb-4">
          <p className="text-sm text-muted-foreground">
            {sorted.length} product{sorted.length === 1 ? '' : 's'}
            {q && <span> matching &ldquo;{q}&rdquo;</span>}
          </p>
        </div>

        {/* Products — consistent card heights via items-stretch */}
        {sorted.length === 0 ? (
          <EmptyState
            title="No products here yet"
            description="This store hasn't listed any matching products."
            icon={<Package size={36} />}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mb-12 items-stretch">
            {sorted.map((p) => (
              <ProductCard key={p.id} product={p} onClick={() => navigate(`/product/${p.slug}`)} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
