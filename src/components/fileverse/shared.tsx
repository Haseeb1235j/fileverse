'use client'

import { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Star, ShieldCheck, Package, TriangleAlert } from 'lucide-react'
import { ProductBox } from '@/components/fileverse/ProductBox'
import { getBoxPaint, getCoverImage, getStoreColors } from '@/lib/boxPaint'
import type { Product, SellerProfile } from '@/lib/types'
import { getCategoryName } from '@/lib/categories'
import { formatMoney } from '@/lib/finance'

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

/** The product card used everywhere: marketplace, stores and the home page. */
export function ProductCard({ product, onClick }: { product: Product; onClick?: () => void }) {
  return (
    <button onClick={onClick} className="group text-left w-full h-full flex flex-col bg-card rounded-[20px] overflow-hidden">
      <div className="fv-stage w-full aspect-[4/3] shrink-0">
        <div className="absolute left-1/2 -translate-x-1/2 bottom-[16%]">
          <ProductBox
            title={product.title}
            paint={getBoxPaint(product)}
            image={getCoverImage(product)}
            label={getCategoryName(product.category || '')}
            width="8.6rem"
          />
        </div>
        {product.isFeatured && (
          <span className="absolute top-3 left-3 bg-card text-foreground text-xs font-semibold px-2.5 py-1 rounded-lg">Featured</span>
        )}
      </div>

      <div className="p-5 flex flex-col flex-1 w-full">
        <h3 className="font-bold text-[17px] leading-snug line-clamp-2 group-hover:underline underline-offset-4 decoration-2">{product.title}</h3>
        {product.shortDescription && (
          <p className="text-sm text-muted-foreground mt-1.5 line-clamp-2">{product.shortDescription}</p>
        )}
        <div className="mt-auto pt-5 flex items-end justify-between gap-3">
          <span className="text-2xl font-extrabold tracking-tight">{product.isFree ? 'Free' : formatMoney(product.price, product.currency)}</span>
          {product.ratingCount > 0 ? (
            <span className="inline-flex items-center gap-1 text-sm font-semibold">
              <Star size={14} className="fill-yellow-400 text-yellow-400" /> {product.ratingAverage.toFixed(1)}
            </span>
          ) : (
            product.salesCount > 0 && <span className="text-sm text-muted-foreground">{product.salesCount} sold</span>
          )}
        </div>
        {product.seller?.storeName && (
          <p className="mt-2 text-sm text-muted-foreground flex items-center gap-1 min-w-0">
            <span className="truncate">{product.seller.storeName}</span>
            {product.seller.verificationStatus === 'verified' && <ShieldCheck size={14} className="text-cyan-400 shrink-0" />}
          </p>
        )}
      </div>
    </button>
  )
}

export function ProductCardSkeleton() {
  return (
    <div className="h-full rounded-[20px] overflow-hidden bg-card">
      <div className="fv-skeleton aspect-[4/3] w-full" />
      <div className="p-5 space-y-3">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-7 w-20 mt-5" />
      </div>
    </div>
  )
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
      <div className="mb-3 text-muted-foreground">{icon || <Package size={40} />}</div>
      <h3 className="text-lg font-semibold">{title}</h3>
      {description && <p className="text-sm text-muted-foreground mt-1 max-w-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="glass-card p-8 text-center">
      <TriangleAlert size={32} className="mx-auto mb-2 text-rose-400" />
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
            className="w-12 h-12 rounded-xl flex items-center justify-center font-display text-lg"
            style={getStoreColors(seller)}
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
    primary: 'bg-violet-500/15 text-violet-300',
    accent: 'bg-cyan-500/15 text-cyan-300',
    emerald: 'bg-emerald-500/15 text-emerald-300',
    amber: 'bg-amber-500/15 text-amber-300',
    rose: 'bg-rose-500/15 text-rose-300',
  }
  return (
    <Card className="glass-card p-4">
      <div className={`self-start inline-flex p-2 rounded-lg ${accentMap[accent]} mb-3`}>{icon}</div>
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
