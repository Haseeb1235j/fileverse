'use client'

import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Slider } from '@/components/ui/slider'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { ProductCard, ProductCardSkeleton, EmptyState } from '@/components/fileverse/shared'
import { MarketplaceSearch } from '@/components/fileverse/MarketplaceSearch'
import { apiGet } from '@/lib/apiClient'
import { getCategoryName } from '@/lib/categories'
import type { Product } from '@/lib/types'
import { CATEGORIES } from '@/lib/categories'
import { SlidersHorizontal, RotateCcw, X, ShieldCheck, Sparkles, Package } from 'lucide-react'

interface Props {
  navigate: (to: string) => void
  initialQuery?: Record<string, string>
}

const PRODUCT_TYPES = [
  { v: 'all', l: 'All types' }, { v: 'template', l: 'Template' }, { v: 'bundle', l: 'Bundle' },
  { v: 'prompt-pack', l: 'Prompt pack' }, { v: 'notion-template', l: 'Notion template' },
  { v: 'ebook', l: 'eBook' }, { v: 'course', l: 'Course' }, { v: 'digital', l: 'Digital' },
]
const SORTS = [
  { v: 'newest', l: 'Newest' }, { v: 'popular', l: 'Most popular' }, { v: 'trending', l: 'Trending' },
  { v: 'price_asc', l: 'Price: Low → High' }, { v: 'price_desc', l: 'Price: High → Low' },
]

export function MarketplacePage({ navigate, initialQuery = {} }: Props) {
  const [products, setProducts] = useState<Product[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState(initialQuery.q || '')
  const [category, setCategory] = useState(initialQuery.category || 'all')
  const [productType, setProductType] = useState('all')
  const [sort, setSort] = useState(initialQuery.sort || 'newest')
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 1000])
  const [minRating, setMinRating] = useState(0)
  const [freeOnly, setFreeOnly] = useState(initialQuery.free === 'true')
  const [verifiedOnly, setVerifiedOnly] = useState(false)
  const [licenseOnly, setLicenseOnly] = useState(false)
  const [secureOnly, setSecureOnly] = useState(false)
  const [showFilters, setShowFilters] = useState(false)

  const fetchProducts = async () => {
    setError(null)
    try {
      const params = new URLSearchParams()
      if (q) params.set('q', q)
      if (category !== 'all') params.set('category', category)
      if (productType !== 'all') params.set('productType', productType)
      params.set('sort', sort)
      if (priceRange[0] > 0) params.set('minPrice', String(priceRange[0]))
      if (priceRange[1] < 1000) params.set('maxPrice', String(priceRange[1]))
      if (minRating) params.set('minRating', String(minRating))
      if (freeOnly) params.set('free', 'true')
      if (verifiedOnly) params.set('verified', 'true')
      if (licenseOnly) params.set('license', 'true')
      if (secureOnly) params.set('secure', 'true')
      const data = await apiGet<{ products: Product[] }>(`/api/products?${params.toString()}`)
      setProducts(data.products)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load products')
      setProducts(null) // unknown, which is not the same as "no products"
    }
  }

  useEffect(() => {
    const t = setTimeout(fetchProducts, 200)
    return () => clearTimeout(t)

  }, [q, category, productType, sort, priceRange, minRating, freeOnly, verifiedOnly, licenseOnly, secureOnly])

  const resetFilters = () => {
    setQ(''); setCategory('all'); setProductType('all'); setSort('newest')
    setPriceRange([0, 1000]); setMinRating(0); setFreeOnly(false)
    setVerifiedOnly(false); setLicenseOnly(false); setSecureOnly(false)
  }

  const activeFilterCount = useMemo(() => {
    let c = 0
    if (category !== 'all') c++
    if (productType !== 'all') c++
    if (minRating) c++
    if (freeOnly) c++; if (verifiedOnly) c++; if (licenseOnly) c++; if (secureOnly) c++
    if (priceRange[0] > 0 || priceRange[1] < 1000) c++
    return c
  }, [category, productType, minRating, freeOnly, verifiedOnly, licenseOnly, secureOnly, priceRange])

  // Applied-filter chips (removable)
  const chips: { key: string; label: string; clear: () => void }[] = []
  if (category !== 'all') chips.push({ key: 'cat', label: getCategoryName(category), clear: () => setCategory('all') })
  if (productType !== 'all') chips.push({ key: 'type', label: PRODUCT_TYPES.find((t) => t.v === productType)?.l || productType, clear: () => setProductType('all') })
  if (freeOnly) chips.push({ key: 'free', label: 'Free', clear: () => setFreeOnly(false) })
  if (verifiedOnly) chips.push({ key: 'ver', label: 'Verified seller', clear: () => setVerifiedOnly(false) })
  if (licenseOnly) chips.push({ key: 'lic', label: 'License included', clear: () => setLicenseOnly(false) })
  if (secureOnly) chips.push({ key: 'sec', label: 'Secure download', clear: () => setSecureOnly(false) })
  if (minRating) chips.push({ key: 'rat', label: `${minRating}+ ★`, clear: () => setMinRating(0) })
  if (priceRange[0] > 0 || priceRange[1] < 1000) chips.push({ key: 'price', label: `₹${priceRange[0]}–₹${priceRange[1]}${priceRange[1] >= 1000 ? '+' : ''}`, clear: () => setPriceRange([0, 1000]) })

  const quickCats = CATEGORIES.slice(0, 9)

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* ── Header band ── */}
      <div className="relative overflow-hidden rounded-3xl border border-white/10 glass-card p-7 sm:p-10 mb-6">
        <div className="absolute -top-28 -right-20 w-80 h-80 rounded-full blur-3xl pointer-events-none fv-pulse-glow" style={{ background: 'var(--fv-aura-1)' }} />
        <div className="absolute -bottom-28 -left-20 w-80 h-80 rounded-full blur-3xl pointer-events-none fv-pulse-glow" style={{ background: 'var(--fv-aura-2)', animationDelay: '1.5s' }} />
        <div className="relative">
          <div className="inline-flex items-center gap-2.5 text-[11px] font-semibold text-primary/80 uppercase tracking-[0.22em] mb-3">
            <span className="h-px w-6 bg-gradient-to-r from-transparent to-primary/60" />
            Curated marketplace
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Discover premium digital products</h1>
          <p className="text-muted-foreground mt-2 max-w-xl leading-relaxed">
            Templates, AI prompts, code kits, ebooks and more — reviewed, licensed, and ready to download.
          </p>
          <div className="mt-6">
            <MarketplaceSearch
              value={q}
              onValueChange={setQ}
              onPickProduct={(slug) => navigate(`/product/${slug}`)}
              onPickCategory={(id) => setCategory(id)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-4 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><Package size={13} /> {products ? products.length : '—'} products live</span>
            <span className="inline-flex items-center gap-1.5"><Sparkles size={13} className="text-violet-400" /> {CATEGORIES.length} categories</span>
            <span className="inline-flex items-center gap-1.5"><ShieldCheck size={13} className="text-emerald-400" /> Secure, licensed downloads</span>
          </div>
        </div>
      </div>

      {/* ── Quick category pills ── */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-6 fv-scroll">
        <CatPill active={category === 'all'} onClick={() => setCategory('all')}>All</CatPill>
        {quickCats.map((c) => (
          <CatPill key={c.id} active={category === c.id} onClick={() => setCategory(c.id)}>{c.name}</CatPill>
        ))}
      </div>

      {/* ── Toolbar: count + applied chips · sort · filters ── */}
      <div className="flex items-start justify-between gap-3 mb-5 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap min-h-[2.25rem]">
          <p className="text-sm font-medium">{products ? `${products.length} result${products.length === 1 ? '' : 's'}` : error ? 'Products unavailable' : 'Loading…'}</p>
          {chips.map((ch) => (
            <button
              key={ch.key}
              onClick={ch.clear}
              className="group inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 rounded-full text-xs bg-primary/10 border border-primary/25 text-foreground hover:bg-primary/20 transition-colors"
            >
              {ch.label} <X size={12} className="opacity-60 group-hover:opacity-100" />
            </button>
          ))}
          {chips.length > 0 && (
            <button onClick={resetFilters} className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2">Clear all</button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Select value={sort} onValueChange={setSort}>
            <SelectTrigger className="glass h-10 w-[176px]"><SelectValue /></SelectTrigger>
            <SelectContent>{SORTS.map((s) => <SelectItem key={s.v} value={s.v}>{s.l}</SelectItem>)}</SelectContent>
          </Select>
          <Button variant="outline" onClick={() => setShowFilters((v) => !v)} className="md:hidden gap-1 h-10">
            <SlidersHorizontal size={14} /> Filters
            {activeFilterCount > 0 && <Badge className="ml-1">{activeFilterCount}</Badge>}
          </Button>
        </div>
      </div>

      {/* ── Body: sidebar + grid ── */}
      <div className="grid md:grid-cols-[240px_1fr] gap-6">
        <aside className={`${showFilters ? 'block' : 'hidden'} md:block`}>
          <div className="glass-card p-5 sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto fv-scroll">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-semibold text-sm flex items-center gap-2"><SlidersHorizontal size={14} /> Refine</h3>
              {activeFilterCount > 0 && (
                <button onClick={resetFilters} className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1"><RotateCcw size={12} /> Reset</button>
              )}
            </div>

            <FilterBlock label="Category">
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="glass h-10"><SelectValue /></SelectTrigger>
                <SelectContent className="max-h-72">
                  <SelectItem value="all">All categories</SelectItem>
                  {CATEGORIES.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </FilterBlock>

            <FilterBlock label="Product type">
              <Select value={productType} onValueChange={setProductType}>
                <SelectTrigger className="glass h-10"><SelectValue /></SelectTrigger>
                <SelectContent>{PRODUCT_TYPES.map((t) => <SelectItem key={t.v} value={t.v}>{t.l}</SelectItem>)}</SelectContent>
              </Select>
            </FilterBlock>

            <FilterBlock label="Price range">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs text-muted-foreground">Budget</span>
                <span className="text-xs font-medium">₹{priceRange[0]} – ₹{priceRange[1]}{priceRange[1] >= 1000 ? '+' : ''}</span>
              </div>
              <Slider value={priceRange} onValueChange={(v) => setPriceRange([v[0], v[1]] as [number, number])} min={0} max={1000} step={50} />
            </FilterBlock>

            <FilterBlock label="Minimum rating">
              <Select value={String(minRating)} onValueChange={(v) => setMinRating(Number(v))}>
                <SelectTrigger className="glass h-10"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">Any rating</SelectItem>
                  <SelectItem value="3">3+ ★</SelectItem>
                  <SelectItem value="4">4+ ★</SelectItem>
                  <SelectItem value="4.5">4.5+ ★</SelectItem>
                </SelectContent>
              </Select>
            </FilterBlock>

            <FilterBlock label="Quality" last>
              <div className="space-y-2.5">
                <ToggleRow checked={freeOnly} onChange={setFreeOnly} label="Free only" />
                <ToggleRow checked={verifiedOnly} onChange={setVerifiedOnly} label="Verified seller" />
                <ToggleRow checked={licenseOnly} onChange={setLicenseOnly} label="License included" />
                <ToggleRow checked={secureOnly} onChange={setSecureOnly} label="Secure download" />
              </div>
            </FilterBlock>
          </div>
        </aside>

        <div>
          {error && (
            <div className="glass-card p-4 mb-4 text-rose-300 text-sm flex items-center justify-between">
              <span>{error}</span>
              <Button size="sm" variant="ghost" onClick={fetchProducts}>Retry</Button>
            </div>
          )}
          {error ? null : !products ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {Array.from({ length: 6 }).map((_, i) => <ProductCardSkeleton key={i} />)}
            </div>
          ) : products.length === 0 ? (
            <EmptyState
              title="No products found"
              description="Try adjusting your filters or search terms."
              action={<Button onClick={resetFilters} variant="outline">Reset filters</Button>}
              icon="🔍"
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {products.map((p, i) => (
                <motion.div
                  key={p.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: Math.min(i, 8) * 0.04, ease: [0.16, 1, 0.3, 1] }}
                >
                  <ProductCard product={p} onClick={() => navigate(`/product/${p.slug}`)} />
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function CatPill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`whitespace-nowrap px-4 py-1.5 rounded-full text-sm font-medium transition-all duration-300 ${
        active
          ? 'fv-gradient-primary text-white border-0'
          : 'glass border border-white/10 text-muted-foreground hover:text-foreground hover:border-primary/30'
      }`}
    >
      {children}
    </button>
  )
}

function FilterBlock({ label, children, last }: { label: string; children: React.ReactNode; last?: boolean }) {
  return (
    <div className={`${last ? '' : 'border-b border-white/[0.06] pb-5 mb-5'}`}>
      <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70 mb-2.5 block">{label}</Label>
      {children}
    </div>
  )
}

function ToggleRow({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex items-center gap-2.5 text-sm cursor-pointer group">
      <Checkbox checked={checked} onCheckedChange={(v) => onChange(v === true)} />
      <span className="text-muted-foreground group-hover:text-foreground transition-colors">{label}</span>
    </label>
  )
}
