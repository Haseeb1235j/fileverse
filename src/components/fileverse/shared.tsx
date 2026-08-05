'use client'

import { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Star, ShieldCheck, Download, Lock, Heart, Share2, FileText, Sparkles, Eye } from 'lucide-react'
import type { Product, SellerProfile } from '@/lib/types'
import { parseTags } from '@/lib/apiClient'
import { getCategoryName } from '@/lib/categories'
import { formatMoney } from '@/lib/finance'

/**
 * Get CSS background style for a product cover.
 * Priority: cover_image_url (if it's an image URL/data URL) > cover_gradient > default gradient.
 */
export function getCoverStyle(product: { coverImageUrl?: string | null; coverGradient?: string | null }): React.CSSProperties {
  const url = product.coverImageUrl
  // If coverImageUrl is an actual image (http/data URL), use it as background-image
  if (url && (url.startsWith('http') || url.startsWith('data:') || url.startsWith('/'))) {
    return { backgroundImage: `url(${url})`, backgroundSize: 'cover', backgroundPosition: 'center' }
  }
  // If coverImageUrl is a gradient string, use it directly
  if (url && url.startsWith('linear-gradient')) {
    return { background: url }
  }
  // Fallback to coverGradient
  if (product.coverGradient) {
    return { background: product.coverGradient }
  }
  // Default
  return { background: 'linear-gradient(135deg,#312e81,#0e7490)' }
}

export function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={size}
          className={n <= Math.round(rating) ? 'fill-yellow-400 text-yellow-400' : 'text-muted-foreground/40'}
        />
      ))}
      <span className="ml-1 text-xs text-muted-foreground">{rating.toFixed(1)}</span>
    </span>
  )
}

// ProductCard is the premium card used everywhere (marketplace, storefront,
// related products). FeaturedProductCard (below) is the same implementation —
// one source of truth so the whole app stays visually consistent.
export function ProductCard({ product, onClick }: { product: Product; onClick?: () => void }) {
  return <FeaturedProductCard product={product} onClick={onClick} />
}

/**
 * FeaturedProductCard — a premium, curated card variant for the landing
 * "Featured products" section. Same data as ProductCard, elevated presentation:
 * refined glass badges, softer cover treatment, cleaner hierarchy, tasteful
 * hover (lift + glow + slow image zoom). Theme-aware via --fv-glow.
 */
export function FeaturedProductCard({ product, onClick }: { product: Product; onClick?: () => void }) {
  const tags = parseTags(product.tags).slice(0, 2)
  const url = product.coverImageUrl
  const hasImage = !!(url && (url.startsWith('http') || url.startsWith('data:') || url.startsWith('/')))
  const storeInitial = (product.seller?.storeName || '?').charAt(0).toUpperCase()

  return (
    <button onClick={onClick} className="group text-left w-full h-full [perspective:1000px]">
      <div
        className="relative h-full flex flex-col rounded-2xl overflow-hidden
          border border-white/[0.08]
          bg-[linear-gradient(180deg,rgba(255,255,255,0.05),rgba(255,255,255,0.012))]
          backdrop-blur-xl
          shadow-[0_2px_18px_-10px_rgba(0,0,0,0.55)]
          transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]
          group-hover:-translate-y-1.5 group-hover:border-primary/25
          group-hover:shadow-[0_0_0_1px_rgba(124,58,237,0.14),0_22px_55px_-18px_rgba(0,0,0,0.7),0_0_44px_-14px_var(--fv-glow)]"
      >
        {/* ── Cover ── */}
        <div className="relative aspect-[16/10] w-full overflow-hidden flex-shrink-0">
          {/* base image / gradient — slow zoom on hover */}
          <div
            className="absolute inset-0 transition-transform duration-[900ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.07]"
            style={getCoverStyle(product)}
          />
          {/* controlled darkening — mutes bright covers into a refined, moodier tone */}
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.30),rgba(0,0,0,0.10)_42%,rgba(0,0,0,0.64))]" />
          {/* soft light-source highlight (top-left) — gives flat gradients real depth */}
          <div className="absolute inset-0 bg-[radial-gradient(130%_90%_at_18%_-10%,rgba(255,255,255,0.16),transparent_55%)]" />
          {/* elegant dot texture — only on flat gradient covers, not photos */}
          {!hasImage && (
            <div
              className="absolute inset-0 opacity-[0.12] mix-blend-soft-light"
              style={{ backgroundImage: 'radial-gradient(rgba(255,255,255,0.7) 0.5px, transparent 0.6px)', backgroundSize: '13px 13px' }}
            />
          )}
          {/* inner ring for a crafted edge */}
          <div className="absolute inset-0 ring-1 ring-inset ring-white/[0.06]" />

          {/* top-left — status */}
          <div className="absolute top-3 left-3 flex items-center gap-1.5">
            {product.isFeatured && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wide text-amber-100 bg-amber-400/15 border border-amber-200/25 backdrop-blur-md">
                <Star size={9} className="fill-amber-200 text-amber-200" /> Featured
              </span>
            )}
            {product.isFree && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wide text-emerald-100 bg-emerald-400/15 border border-emerald-200/25 backdrop-blur-md">
                Free
              </span>
            )}
          </div>
          {/* top-right — trust chips (icon-led, minimal) */}
          <div className="absolute top-3 right-3 flex items-center gap-1.5">
            {product.demoAvailable && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium text-white/90 bg-black/45 border border-white/15 backdrop-blur-md">
                <Eye size={10} /> Demo
              </span>
            )}
            {product.secureDownload && (
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full text-white/85 bg-black/45 border border-white/15 backdrop-blur-md" title="Secure download">
                <Lock size={10} />
              </span>
            )}
          </div>
          {/* bottom-left — category */}
          <div className="absolute bottom-3 left-3">
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium text-white/85 bg-black/40 border border-white/10 backdrop-blur-md">
              {getCategoryName(product.category || '')}
            </span>
          </div>
        </div>

        {/* ── Body ── */}
        <div className="p-5 flex flex-col flex-1">
          <h3 className="font-semibold text-[15px] leading-snug line-clamp-2 tracking-tight min-h-[2.6rem] group-hover:text-primary transition-colors duration-300">
            {product.title}
          </h3>
          {product.shortDescription && (
            <p className="text-[13px] text-muted-foreground/85 mt-1.5 line-clamp-2 leading-relaxed">
              {product.shortDescription}
            </p>
          )}

          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-3">
              {tags.map((t) => (
                <span key={t} className="text-[10px] text-muted-foreground/70 px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.06]">
                  {t}
                </span>
              ))}
            </div>
          )}

          {/* spacer keeps footers aligned across cards */}
          <div className="flex-1" />

          {/* seller */}
          {product.seller?.storeName && (
            <div className="flex items-center gap-2 mt-4 text-xs">
              <span
                className="w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0"
                style={{ background: 'linear-gradient(135deg,var(--fv-g1),var(--fv-g2))' }}
              >
                {storeInitial}
              </span>
              <span className="text-muted-foreground truncate">{product.seller.storeName}</span>
              {product.seller.verificationStatus === 'verified' && (
                <ShieldCheck size={12} className="text-cyan-400 flex-shrink-0" />
              )}
            </div>
          )}

          {/* footer — price + rating/sales */}
          <div className="flex items-end justify-between mt-4 pt-4 border-t border-white/[0.07]">
            <div>
              <div className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground/55 mb-0.5">Price</div>
              {product.isFree ? (
                <span className="text-xl font-bold text-emerald-400">Free</span>
              ) : (
                <span className="text-xl font-bold tracking-tight">{formatMoney(product.price, product.currency)}</span>
              )}
            </div>
            <div className="text-right">
              <div className="inline-flex items-center gap-1 text-xs">
                <Star size={12} className="fill-amber-400 text-amber-400" />
                <span className="font-medium">{product.ratingAverage > 0 ? product.ratingAverage.toFixed(1) : 'New'}</span>
              </div>
              <div className="text-[11px] text-muted-foreground/70 mt-0.5 inline-flex items-center gap-1 justify-end">
                <Download size={10} /> {product.salesCount} sold
              </div>
            </div>
          </div>
        </div>
      </div>
    </button>
  )
}

/**
 * Skeleton matched to the FeaturedProductCard proportions.
 */
export function FeaturedProductCardSkeleton() {
  return (
    <div className="h-full rounded-2xl overflow-hidden border border-white/[0.06] bg-white/[0.02]">
      <div className="fv-skeleton aspect-[16/10] w-full" />
      <div className="p-5 space-y-3">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-2/3" />
        <div className="flex justify-between pt-4">
          <Skeleton className="h-7 w-20" />
          <Skeleton className="h-7 w-16" />
        </div>
      </div>
    </div>
  )
}

export function ProductCardSkeleton() {
  return <FeaturedProductCardSkeleton />
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string
  description?: string
  action?: ReactNode
  icon?: ReactNode
}) {
  return (
    <div className="glass-card p-10 text-center flex flex-col items-center">
      <div className="text-5xl mb-3 opacity-60">{icon || '📭'}</div>
      <h3 className="text-lg font-semibold">{title}</h3>
      {description && <p className="text-sm text-muted-foreground mt-1 max-w-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="glass-card p-8 text-center">
      <div className="text-3xl mb-2">⚠️</div>
      <h3 className="font-semibold mb-1">Something went wrong</h3>
      <p className="text-sm text-muted-foreground mb-4">{message}</p>
      {onRetry && <Button onClick={onRetry}>Try again</Button>}
    </div>
  )
}

export function SellerCard({ seller, productCount, onClick }: { seller: SellerProfile; productCount?: number; onClick?: () => void }) {
  return (
    <button onClick={onClick} className="text-left w-full group">
      <Card className="glass-card p-4 hover:ring-2 hover:ring-primary/40 transition">
        <div className="flex items-center gap-3">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center font-bold text-white"
            style={{ background: seller.bannerGradient || 'linear-gradient(135deg,#7c3aed,#0891b2)' }}
          >
            {seller.storeName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1">
              <h4 className="font-semibold truncate group-hover:text-primary">{seller.storeName}</h4>
              {seller.verificationStatus === 'verified' && <ShieldCheck size={14} className="text-cyan-400" />}
            </div>
            <p className="text-xs text-muted-foreground line-clamp-1">{seller.storeDescription || '—'}</p>
            <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
              <span>★ {seller.rating.toFixed(1)}</span>
              <span>{seller.totalSales} sales</span>
              {productCount !== undefined && <span>{productCount} products</span>}
            </div>
          </div>
        </div>
      </Card>
    </button>
  )
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="text-muted-foreground mt-1">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function BadgeTile({ icon, label, value, accent = 'primary' }: { icon: ReactNode; label: string; value: ReactNode; accent?: 'primary' | 'accent' | 'emerald' | 'amber' | 'rose' }) {
  const accentMap: Record<string, string> = {
    primary: 'from-violet-500/20 to-violet-500/5 text-violet-300',
    accent: 'from-cyan-500/20 to-cyan-500/5 text-cyan-300',
    emerald: 'from-emerald-500/20 to-emerald-500/5 text-emerald-300',
    amber: 'from-amber-500/20 to-amber-500/5 text-amber-300',
    rose: 'from-rose-500/20 to-rose-500/5 text-rose-300',
  }
  return (
    <Card className="glass-card p-4">
      <div className={`inline-flex p-2 rounded-lg bg-gradient-to-br ${accentMap[accent]} mb-3`}>{icon}</div>
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-xs text-muted-foreground mt-0.5">{label}</div>
    </Card>
  )
}

export function AvatarText({ name, src, size = 36 }: { name: string; src?: string | null; size?: number }) {
  if (src) {
     
    return <img src={src} alt={name} width={size} height={size} className="rounded-full" />
  }
  return (
    <Avatar style={{ width: size, height: size }}>
      <AvatarFallback>{name?.charAt(0).toUpperCase() || '?'}</AvatarFallback>
    </Avatar>
  )
}

export function HeroIcons() {
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <Sparkles size={14} className="text-violet-400" />
      <FileText size={14} className="text-cyan-400" />
      <Heart size={14} className="text-rose-400" />
      <Share2 size={14} className="text-emerald-400" />
    </div>
  )
}
