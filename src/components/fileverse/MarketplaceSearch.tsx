'use client'

// Smart marketplace search: live product/category suggestions as you type,
// with typo tolerance ("did you mean…"). Runs entirely client-side off a
// one-time product index, so every keystroke is instant.

import { useEffect, useMemo, useRef, useState } from 'react'
import { Input } from '@/components/ui/input'
import { apiGet, parseTags } from '@/lib/apiClient'
import { getCategoryName, CATEGORIES } from '@/lib/categories'
import { formatMoney } from '@/lib/finance'
import type { Product } from '@/lib/types'
import { Search, CornerDownLeft, WandSparkles, Package, Tag } from 'lucide-react'

interface Idx {
  slug: string; title: string; category: string; tags: string[]
  price: number; isFree: boolean; cover?: string; gradient?: string; seller: string
}

const isImg = (u?: string | null) => !!(u && (u.startsWith('http') || u.startsWith('data:') || u.startsWith('/')))

// Bounded Levenshtein for short strings (typo distance).
function lev(a: string, b: string): number {
  const m = a.length, n = b.length
  if (!m) return n
  if (!n) return m
  const d = Array.from({ length: m + 1 }, (_, i) => i)
  for (let j = 1; j <= n; j++) {
    let prev = d[0]; d[0] = j
    for (let i = 1; i <= m; i++) {
      const tmp = d[i]
      d[i] = Math.min(d[i] + 1, d[i - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = tmp
    }
  }
  return d[m]
}

interface Props {
  value: string
  onValueChange: (v: string) => void
  onPickProduct: (slug: string) => void
  onPickCategory: (id: string) => void
}

export function MarketplaceSearch({ value, onValueChange, onPickProduct, onPickCategory }: Props) {
  const [idx, setIdx] = useState<Idx[]>([])
  const [open, setOpen] = useState(false)
  const [hi, setHi] = useState(-1)
  const boxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    apiGet<{ products: Product[] }>('/api/products?limit=60')
      .then((d) => setIdx(d.products.map((p) => ({
        slug: p.slug, title: p.title, category: p.category || '', tags: parseTags(p.tags),
        price: p.price, isFree: p.isFree, seller: p.seller?.storeName || '',
        cover: isImg(p.coverImageUrl) ? p.coverImageUrl! : undefined,
        gradient: p.coverGradient || (!isImg(p.coverImageUrl) ? p.coverImageUrl || undefined : undefined),
      }))))
      .catch(() => {})
  }, [])

  useEffect(() => {
    const h = (e: MouseEvent) => { if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])

  // vocabulary for typo correction
  const vocab = useMemo(() => {
    const set = new Set<string>()
    for (const it of idx) {
      for (const w of `${it.title} ${it.tags.join(' ')} ${getCategoryName(it.category)} ${it.seller}`.toLowerCase().split(/[^a-z0-9]+/)) {
        if (w.length >= 3) set.add(w)
      }
    }
    for (const c of CATEGORIES) for (const w of c.name.toLowerCase().split(/[^a-z0-9]+/)) if (w.length >= 3) set.add(w)
    return [...set]
  }, [idx])

  const { products, cats, didYouMean } = useMemo(() => {
    const raw = value.trim().toLowerCase()
    if (!raw) return { products: [] as Idx[], cats: [] as { id: string; name: string }[], didYouMean: undefined as string | undefined }
    const qwords = raw.split(/\s+/).filter((w) => w.length >= 2)

    const scored = idx.map((it) => {
      const title = it.title.toLowerCase()
      const hayWords = `${title} ${it.tags.join(' ')} ${getCategoryName(it.category)} ${it.seller}`.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
      let score = 0
      for (const qw of qwords) {
        if (title.startsWith(qw)) { score += 6; continue }
        if (title.includes(qw)) { score += 4; continue }
        if (hayWords.some((w) => w.includes(qw))) { score += 2; continue }
        let best = 9
        for (const w of hayWords) if (Math.abs(w.length - qw.length) <= 2) { const dd = lev(qw, w); if (dd < best) best = dd; if (best === 0) break }
        if (best <= (qw.length <= 4 ? 1 : 2)) score += 2
      }
      return { it, score }
    }).filter((s) => s.score > 0).sort((a, b) => b.score - a.score)

    const cats = CATEGORIES
      .filter((c) => { const n = c.name.toLowerCase(); return qwords.some((qw) => n.includes(qw) || lev(qw, n.split(' ')[0]) <= 1) })
      .slice(0, 3)

    // did-you-mean: single-word query with no direct hits but a close vocab term
    let didYouMean: string | undefined
    if (!raw.includes(' ') && raw.length >= 3) {
      const anyDirect = idx.some((it) => `${it.title} ${it.tags.join(' ')} ${getCategoryName(it.category)} ${it.seller}`.toLowerCase().includes(raw))
      if (!anyDirect) {
        let best: string | undefined; let bestD = 3
        for (const term of vocab) if (Math.abs(term.length - raw.length) <= 3) { const dd = lev(raw, term); if (dd > 0 && dd < bestD) { bestD = dd; best = term } }
        didYouMean = best
      }
    }
    return { products: scored.slice(0, 5).map((s) => s.it), cats, didYouMean }
  }, [value, idx, vocab])

  // flat keyboard list
  const items: (
    | { kind: 'dym'; text: string }
    | { kind: 'product'; it: Idx }
    | { kind: 'cat'; id: string; name: string }
  )[] = []
  if (didYouMean) items.push({ kind: 'dym', text: didYouMean })
  for (const it of products) items.push({ kind: 'product', it })
  for (const c of cats) items.push({ kind: 'cat', id: c.id, name: c.name })

  const activate = (i: number) => {
    const item = items[i]
    if (!item) return
    if (item.kind === 'dym') onValueChange(item.text)
    else if (item.kind === 'product') { onPickProduct(item.it.slug); setOpen(false) }
    else { onPickCategory(item.id); setOpen(false) }
  }

  const showDropdown = open && !!value.trim() && items.length > 0

  return (
    <div ref={boxRef} className="relative max-w-2xl">
      <div className="relative fv-field">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground z-10 transition-colors" />
        <Input
          value={value}
          onChange={(e) => { onValueChange(e.target.value); setOpen(true); setHi(-1) }}
          onFocus={() => { if (value.trim()) setOpen(true) }}
          onKeyDown={(e) => {
            if (!showDropdown) return
            if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(h + 1, items.length - 1)) }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(h - 1, -1)) }
            else if (e.key === 'Enter') { if (hi >= 0) { e.preventDefault(); activate(hi) } else setOpen(false) }
            else if (e.key === 'Escape') setOpen(false)
          }}
          placeholder="Search products, tags, or sellers…"
          className="pl-12 h-12 glass rounded-xl text-base"
          autoComplete="off"
          spellCheck={false}
        />
      </div>

      {showDropdown && (
        <div className="absolute top-full left-0 right-0 mt-2 z-50 glass-card rounded-xl border border-foreground/10 shadow-2xl overflow-hidden py-1.5 max-h-[26rem] overflow-y-auto fv-scroll">
          {didYouMean && (
            <button
              onMouseEnter={() => setHi(0)}
              onClick={() => activate(0)}
              className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-left ${hi === 0 ? 'bg-primary/10' : 'hover:bg-foreground/5'}`}
            >
              <WandSparkles size={15} className="text-violet-300 flex-shrink-0" />
              <span className="text-muted-foreground">Did you mean</span>
              <span className="font-semibold text-foreground">{didYouMean}</span>
              <span className="text-muted-foreground">?</span>
            </button>
          )}

          {products.length > 0 && (
            <>
              <div className="px-4 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/60 flex items-center gap-1.5">
                <Package size={11} /> Products
              </div>
              {products.map((it, k) => {
                const i = (didYouMean ? 1 : 0) + k
                return (
                  <button
                    key={it.slug}
                    onMouseEnter={() => setHi(i)}
                    onClick={() => activate(i)}
                    className={`w-full flex items-center gap-3 px-3 py-2 text-left ${hi === i ? 'bg-primary/10' : 'hover:bg-foreground/5'}`}
                  >
                    <span
                      className="w-9 h-9 rounded-md flex-shrink-0 bg-cover bg-center border border-foreground/10"
                      style={it.cover ? { backgroundImage: `url(${it.cover})` } : { background: it.gradient || 'linear-gradient(#2f86a8,#2f86a8)' }}
                    />
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-medium truncate">{it.title}</span>
                      <span className="block text-[11px] text-muted-foreground truncate">{getCategoryName(it.category)}{it.seller ? ` · ${it.seller}` : ''}</span>
                    </span>
                    <span className="text-xs font-semibold flex-shrink-0">{it.isFree ? <span className="text-emerald-400">Free</span> : formatMoney(it.price)}</span>
                  </button>
                )
              })}
            </>
          )}

          {cats.length > 0 && (
            <>
              <div className="px-4 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/60 flex items-center gap-1.5">
                <Tag size={11} /> Categories
              </div>
              {cats.map((c, k) => {
                const i = (didYouMean ? 1 : 0) + products.length + k
                return (
                  <button
                    key={c.id}
                    onMouseEnter={() => setHi(i)}
                    onClick={() => activate(i)}
                    className={`w-full flex items-center gap-2.5 px-4 py-2 text-sm text-left ${hi === i ? 'bg-primary/10' : 'hover:bg-foreground/5'}`}
                  >
                    <Tag size={14} className="text-cyan-300 flex-shrink-0" />
                    Browse <span className="font-medium">{c.name}</span>
                  </button>
                )
              })}
            </>
          )}

          <div className="px-4 py-2 mt-1 border-t border-foreground/[0.06] text-[11px] text-muted-foreground flex items-center gap-1.5">
            <CornerDownLeft size={12} /> Press Enter to search “{value.trim()}”
          </div>
        </div>
      )}
    </div>
  )
}
