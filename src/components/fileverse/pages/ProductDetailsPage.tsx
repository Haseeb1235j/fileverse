'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { Checkbox } from '@/components/ui/checkbox'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/components/providers/AuthProvider'
import { ProductCard, ProductCardSkeleton, Stars, EmptyState, ErrorState } from '@/components/fileverse/shared'
import { ProductBox } from '@/components/fileverse/ProductBox'
import { getBoxPaint, getCoverImage } from '@/lib/boxPaint'
import { useMoments } from '@/lib/moments'
import { apiGet, apiPost, parseTags, parseSocialLinks } from '@/lib/apiClient'
import { openRazorpayCheckout } from '@/lib/razorpayCheckout'
import { formatMoney } from '@/lib/finance'
import { getCategoryName } from '@/lib/categories'
import type { Product, Review } from '@/lib/types'
import {
  Heart, Share2, ShieldCheck, Lock, Download, FileText, Sparkles, ChevronRight,
  Flag, Store, MessageSquare, ThumbsUp, Copy, ExternalLink, CheckCircle2, X,
  Eye, PlayCircle, AlertCircle,
} from 'lucide-react'

interface Props {
  productId: string
  navigate: (to: string) => void
  affiliateCode?: string
}

export function ProductDetailsPage({ productId, navigate, affiliateCode }: Props) {
  const { profile } = useAuth()
  const { toast } = useToast()
  const [product, setProduct] = useState<Product | null>(null)
  const [related, setRelated] = useState<Product[]>([])
  const [reviews, setReviews] = useState<Review[]>([])
  const [seller, setSeller] = useState<Product['seller'] | null>(null)
  const [files, setFiles] = useState<Array<{ id: string; fileName: string | null; fileSize: number | null; isPreview: boolean }>>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [wishlisted, setWishlisted] = useState(false)
  const [purchaseInProgress, setPurchaseInProgress] = useState(false)
  const [purchased, setPurchased] = useState(false)
  const [licenseAgreed, setLicenseAgreed] = useState(false)
  const [sellerStripeReady, setSellerStripeReady] = useState(true)  // default true for demo mode
  const [sellerStripeStatus, setSellerStripeStatus] = useState('')
  const [showCopyright, setShowCopyright] = useState(false)
  const [newReview, setNewReview] = useState({ rating: 5, comment: '' })
  const [reviewSubmitting, setReviewSubmitting] = useState(false)

  useEffect(() => {
    if (affiliateCode) {
      // track click (best-effort)
      apiPost('/api/affiliate/clicks', { code: affiliateCode }).catch(() => {})
    }
  }, [affiliateCode])

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      // Product + wishlist + purchases are independent — fetch them in parallel
      const [data, wl, purchases] = await Promise.all([
        apiGet<{ product: Product & { files?: Array<{ id: string; fileName: string | null; fileSize: number | null; isPreview: boolean }>; reviews?: Review[]; seller?: Product['seller'] }; related: Product[]; sellerStripeReady?: boolean; sellerStripeStatus?: string }>(`/api/products/${productId}`),
        profile ? apiGet<{ items: Array<{ productId: string }> }>('/api/wishlist').catch(() => null) : Promise.resolve(null),
        profile ? apiGet<{ purchases: Array<{ productId: string; paymentStatus: string }> }>('/api/purchases').catch(() => null) : Promise.resolve(null),
      ])
      setProduct(data.product)
      setRelated(data.related || [])
      setReviews(data.product.reviews || [])
      setSeller(data.product.seller || null)
      setFiles(data.product.files || [])
      setSellerStripeReady(data.sellerStripeReady ?? true)
      setSellerStripeStatus(data.sellerStripeStatus || '')
      if (wl) setWishlisted(wl.items.some((i) => i.productId === data.product.id))
      if (purchases) setPurchased(purchases.purchases.some((p) => p.productId === data.product.id && p.paymentStatus === 'paid'))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load product')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
     
  }, [productId, profile?.id])

  const toggleWishlist = async () => {
    if (!profile) {
      toast({ title: 'Sign in required', description: 'Please sign in to save items to your wishlist.' })
      navigate('/signin')
      return
    }
    try {
      const r = await apiPost<{ wishlisted: boolean }>('/api/wishlist', { productId: product!.id })
      setWishlisted(r.wishlisted)
      toast({ title: r.wishlisted ? 'Added to wishlist' : 'Removed from wishlist' })
    } catch (e) {
      toast({ title: 'Error', description: e instanceof Error ? e.message : 'Failed', variant: 'destructive' })
    }
  }

  const showMoment = useMoments((s) => s.show)
  const celebratePurchase = () => showMoment({
    kind: 'bought',
    title: 'It’s yours!',
    text: 'Your file is in your library, ready to download.',
    box: { title: product!.title, paint: getBoxPaint(product!), image: getCoverImage(product!) },
    to: '/buyer',
  })

  const buy = async () => {
    if (!profile) {
      toast({ title: 'Sign in required', description: 'Please sign in to purchase.' })
      navigate('/signin')
      return
    }
    if (product!.seller!.id && profile.id === (product!.seller as { userId?: string }).userId) {
      toast({ title: 'Cannot buy your own product', variant: 'destructive' })
      return
    }
    if (!licenseAgreed) {
      toast({ title: 'License agreement required', description: 'Please check the license agreement box to continue.', variant: 'destructive' })
      return
    }
    setPurchaseInProgress(true)
    try {
      // Ask the server which payment path is active (never trust a client guess).
      const cfg = await apiGet<{ mode: 'demo' | 'stripe' | 'razorpay'; razorpayKeyId: string | null }>('/api/payment-config')

      // ── Razorpay (India) — modal + webhook-verified unlock ──
      if (cfg.mode === 'razorpay' && !product!.isFree) {
        const order = await apiPost<{
          orderId: string; amount: number; currency: string; keyId: string
          productTitle: string; buyerEmail: string; buyerName: string
        }>('/api/checkout/razorpay/create-order', { productId: product!.id, licenseAgreed, affiliateCode })

        await openRazorpayCheckout({
          keyId: order.keyId,
          orderId: order.orderId,
          amount: order.amount,
          currency: order.currency,
          description: order.productTitle,
          prefillEmail: order.buyerEmail,
          prefillName: order.buyerName,
          onSuccess: async () => {
            toast({ title: 'Payment received', description: 'Confirming and unlocking your library…' })
            // The webhook creates the paid purchase — poll (cache-bypassing) until it lands.
            const unlocked = await pollPurchased(product!.id)
            if (unlocked) {
              setPurchased(true)
              celebratePurchase()
            } else {
              toast({ title: 'Payment confirmed', description: 'Your download will appear in your library shortly.' })
            }
          },
          onDismiss: () => { /* user closed the modal — nothing to do */ },
        })
        // Modal is open; the buyer is now in Razorpay's UI.
        return
      }

      // ── Stripe ──
      if (cfg.mode === 'stripe' && !product!.isFree) {
        const checkoutRes = await fetch('/api/checkout/create-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ productId: product!.id, licenseAgreed, affiliateCode }),
          credentials: 'include',
        })
        const checkoutData = await checkoutRes.json()
        if (checkoutRes.ok && checkoutData.checkoutUrl) {
          window.location.assign(checkoutData.checkoutUrl)
          return
        }
        throw new Error(checkoutData.error || 'Could not start checkout.')
      }

      // ── Free product, or demo mode — no money involved ──
      await apiPost('/api/purchases', { productId: product!.id, affiliateCode })
      setPurchased(true)
      celebratePurchase()
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Purchase failed'
      if (msg.includes('already')) {
        setPurchased(true)
        toast({ title: 'Already in your library', description: 'You already own this product.' })
      } else {
        toast({ title: 'Purchase failed', description: msg, variant: 'destructive' })
      }
    } finally {
      setPurchaseInProgress(false)
    }
  }

  // Poll for the webhook-created purchase, bypassing the GET cache.
  const pollPurchased = async (pid: string): Promise<boolean> => {
    for (let i = 0; i < 15; i++) {
      try {
        const res = await fetch('/api/purchases', { credentials: 'include', cache: 'no-store' })
        if (res.ok) {
          const data = await res.json()
          if ((data.purchases || []).some((p: { productId: string; paymentStatus: string }) => p.productId === pid && p.paymentStatus === 'paid')) {
            return true
          }
        }
      } catch { /* keep polling */ }
      await new Promise((r) => setTimeout(r, 2000))
    }
    return false
  }

  const submitReview = async () => {
    if (!profile) {
      toast({ title: 'Sign in required' })
      navigate('/signin')
      return
    }
    setReviewSubmitting(true)
    try {
      const r = await apiPost<{ review: Review }>(`/api/products/${product!.id}/reviews`, {
        rating: newReview.rating,
        comment: newReview.comment,
      })
      setReviews([r.review, ...reviews])
      setNewReview({ rating: 5, comment: '' })
      toast({ title: 'Review submitted', description: 'Thanks for your feedback!' })
      load()
    } catch (e) {
      toast({ title: 'Could not submit review', description: e instanceof Error ? e.message : 'Try again', variant: 'destructive' })
    } finally {
      setReviewSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="grid lg:grid-cols-[1fr_360px] gap-8">
          <div className="space-y-4">
            <div className="fv-skeleton aspect-[16/9] rounded-xl" />
            <div className="fv-skeleton h-8 w-3/4 rounded" />
            <div className="fv-skeleton h-4 w-1/2 rounded" />
            <div className="fv-skeleton h-24 rounded" />
          </div>
          <div className="fv-skeleton h-80 rounded-xl" />
        </div>
      </div>
    )
  }

  if (error || !product) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16">
        <ErrorState message={error || 'Product not found'} onRetry={() => navigate('/marketplace')} />
      </div>
    )
  }

  const tags = parseTags(product.tags)
  const trustBadges = [
    { label: 'Secure download', icon: <Lock size={12} />, on: product.secureDownload },
    { label: 'License included', icon: <FileText size={12} />, on: product.licenseIncluded },
    { label: 'Verified seller', icon: <ShieldCheck size={12} />, on: seller?.verificationStatus === 'verified' },
  ].filter((b) => b.on)

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Breadcrumb */}
      <nav className="text-sm text-muted-foreground mb-4 flex items-center gap-1.5 flex-wrap">
        <button onClick={() => navigate('/')} className="hover:text-foreground">Home</button>
        <ChevronRight size={14} />
        <button onClick={() => navigate('/marketplace')} className="hover:text-foreground">Marketplace</button>
        {product.category && (
          <>
            <ChevronRight size={14} />
            <button onClick={() => navigate(`/marketplace?category=${product.category}`)} className="hover:text-foreground">
              {getCategoryName(product.category)}
            </button>
          </>
        )}
        <ChevronRight size={14} />
        <span className="text-foreground/80 truncate">{product.title}</span>
      </nav>

      <div className="grid lg:grid-cols-[1fr_360px] gap-8">
        {/* LEFT — preview + details */}
        <div>
          <div className="fv-stage group rounded-[20px] aspect-[4/3] sm:aspect-[16/9]">
            <div className="absolute left-1/2 -translate-x-1/2 bottom-[18%]">
              <ProductBox
                title={product.title}
                paint={getBoxPaint(product)}
                image={getCoverImage(product)}
                label={getCategoryName(product.category || '')}
                width="clamp(9.5rem, 22vw, 17rem)"
              />
            </div>
            {product.previewUrl && (
              <div className="absolute bottom-4 left-4 right-4 bg-card text-foreground rounded-lg p-3 text-sm truncate">
                {product.previewUrl}
              </div>
            )}
          </div>

          <div className="mt-6">
            <h1 className="text-3xl sm:text-5xl leading-[1.08]">{product.title}</h1>
            {product.shortDescription && (
              <p className="text-lg text-muted-foreground mt-2">{product.shortDescription}</p>
            )}
            <div className="flex items-center gap-4 mt-3 text-sm text-muted-foreground">
              {product.ratingCount > 0 ? (
                <>
                  <Stars rating={product.ratingAverage} />
                  <span>({product.ratingCount} reviews)</span>
                </>
              ) : (
                <span>No reviews yet</span>
              )}
              <span>•</span>
              <span>{product.salesCount} sales</span>
              <span>•</span>
              <span>{product.downloadCount} downloads</span>
            </div>
            {trustBadges.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-4">
                {trustBadges.map((b) => (
                  <Badge key={b.label} variant="outline" className="border-emerald-400/30 text-emerald-300 gap-1">
                    {b.icon} {b.label}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <Tabs defaultValue={product.demoAvailable ? 'preview' : 'description'} className="mt-8">
            <TabsList className="bg-card/50 flex-wrap h-auto justify-start">
              {product.demoAvailable && <TabsTrigger value="preview" className="gap-1"><Eye size={14} /> Preview</TabsTrigger>}
              <TabsTrigger value="description">Description</TabsTrigger>
              <TabsTrigger value="files">Files</TabsTrigger>
              <TabsTrigger value="license">License</TabsTrigger>
              <TabsTrigger value="reviews">Reviews ({reviews.length})</TabsTrigger>
              <TabsTrigger value="faq">FAQ</TabsTrigger>
            </TabsList>

            {/* Preview tab — buyer demo */}
            {product.demoAvailable && (
              <TabsContent value="preview" className="mt-4">
                <Card className="glass-card p-6">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-8 h-8 rounded-lg bg-amber-500/20 flex items-center justify-center">
                      <Eye size={16} className="text-amber-300" />
                    </div>
                    <div>
                      <h4 className="font-semibold">Preview this product</h4>
                      <p className="text-xs text-muted-foreground">Preview is provided so you can understand the product before purchase. Full files unlock after payment.</p>
                    </div>
                  </div>

                  {/* Demo content based on previewType */}
                  {product.previewType === 'images' && (() => {
                    let imgs: string[] = []
                    try { imgs = JSON.parse(product.previewImages || '[]') as string[] } catch { /* ignore */ }
                    if (imgs.length === 0) return <p className="text-sm text-muted-foreground">No preview images available.</p>
                    return (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {imgs.map((url, i) => (
                          <div key={i} className="aspect-[4/3] rounded-lg overflow-hidden border border-border">
                            <img src={url} alt={`Preview ${i + 1}`} className="w-full h-full object-cover" />
                          </div>
                        ))}
                      </div>
                    )
                  })()}

                  {product.previewType === 'sample_text' && (
                    <div className="prose prose-invert max-w-none">
                      <pre className="whitespace-pre-wrap text-sm text-foreground/90 font-sans leading-relaxed bg-foreground/5 p-4 rounded-lg border border-border">
                        {product.previewText || 'No sample text provided.'}
                      </pre>
                    </div>
                  )}

                  {product.previewType === 'sample_pdf' && (
                    <div className="text-center py-6">
                      <FileText size={36} className="mx-auto text-amber-300 mb-3" />
                      <p className="text-sm text-muted-foreground mb-3">A preview PDF is available for this product.</p>
                      <Button variant="outline" className="gap-1" onClick={() => toast({ title: 'Preview not available', description: 'PDF previews are not supported yet.' })}>
                        <FileText size={14} /> View Preview PDF
                      </Button>
                    </div>
                  )}

                  {product.previewType === 'media' && product.previewUrl && (
                    <div className="text-center py-6">
                      <p className="text-sm text-muted-foreground mb-3">Watch/listen to a short preview:</p>
                      {product.previewUrl.includes('youtube') || product.previewUrl.includes('youtu.be') ? (
                        <div className="aspect-video rounded-lg overflow-hidden border border-border">
                          <iframe
                            src={`https://www.youtube.com/embed/${product.previewUrl.split(/v=|be\//)[1]?.split('&')[0]}`}
                            className="w-full h-full"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                          />
                        </div>
                      ) : (
                        <Button variant="outline" className="gap-1" onClick={() => window.open(product.previewUrl!, '_blank')}>
                          <ExternalLink size={14} /> Open Preview
                        </Button>
                      )}
                    </div>
                  )}

                  {product.previewType === 'live_demo_url' && product.previewUrl && (
                    <div className="text-center py-6">
                      <PlayCircle size={36} className="mx-auto text-violet-300 mb-3" />
                      <p className="text-sm text-muted-foreground mb-3">Try this product live before buying.</p>
                      <Button className="gap-1" onClick={() => window.open(product.previewUrl!, '_blank')}>
                        <ExternalLink size={14} /> Open Live Demo
                      </Button>
                    </div>
                  )}

                  {product.previewType === 'readme' && (
                    <div className="prose prose-invert max-w-none">
                      <pre className="whitespace-pre-wrap text-sm text-foreground/90 font-mono leading-relaxed bg-foreground/5 p-4 rounded-lg border border-border overflow-x-auto">
                        {product.readmePreview || 'No documentation provided.'}
                      </pre>
                    </div>
                  )}

                  {product.previewType === 'none' && (
                    <p className="text-sm text-muted-foreground text-center py-6">No public demo added. Check description, reviews, and seller details before purchase.</p>
                  )}

                  {/* Trust badges */}
                  <div className="flex flex-wrap gap-2 mt-6 pt-4 border-t border-border">
                    <Badge variant="outline" className="gap-1 border-emerald-400/30 text-emerald-300"><Eye size={10} /> Demo Available</Badge>
                    <Badge variant="outline" className="gap-1 border-cyan-400/30 text-cyan-300"><Lock size={10} /> Secure Download</Badge>
                    <Badge variant="outline" className="gap-1 border-violet-400/30 text-violet-300"><FileText size={10} /> License Included</Badge>
                    <Badge variant="outline" className="gap-1 border-amber-400/30 text-amber-300"><ShieldCheck size={10} /> Refund Policy</Badge>
                  </div>
                </Card>
              </TabsContent>
            )}

            <TabsContent value="description" className="mt-4">
              <Card className="glass-card p-6">
                <p className="text-foreground/90 leading-relaxed whitespace-pre-wrap">{product.description}</p>
                {tags.length > 0 && (
                  <div className="mt-6 pt-6 border-t border-border">
                    <h4 className="text-sm font-semibold mb-2">Tags</h4>
                    <div className="flex flex-wrap gap-2">
                      {tags.map((t) => (
                        <Badge key={t} variant="outline">{t}</Badge>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            </TabsContent>

            <TabsContent value="files" className="mt-4">
              <Card className="glass-card p-6">
                <h4 className="font-semibold mb-3">What's included</h4>
                <ul className="space-y-2">
                  {files.map((f) => (
                    <li key={f.id} className="flex items-center justify-between p-3 rounded-lg bg-foreground/5 border border-border">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-primary/20 flex items-center justify-center">
                          <FileText size={16} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{f.fileName || 'Unnamed file'}</p>
                          <p className="text-xs text-muted-foreground">
                            {f.isPreview ? 'Preview file (public)' : 'Paid file (secure download)'} • {formatBytes(f.fileSize || 0)}
                          </p>
                        </div>
                      </div>
                      {f.isPreview ? (
                        <Badge variant="outline" className="text-emerald-300">Preview</Badge>
                      ) : (
                        <Badge variant="outline" className="gap-1"><Lock size={10} /> Secure</Badge>
                      )}
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-muted-foreground mt-4 flex items-start gap-2">
                  <ShieldCheck size={14} className="text-emerald-400 mt-0.5 flex-shrink-0" />
                  Paid files are stored in a private Supabase Storage bucket and only accessible via signed URLs
                  issued by the <code className="bg-foreground/5 px-1 rounded">create-signed-download</code> edge function after purchase verification.
                </p>
              </Card>
            </TabsContent>

            <TabsContent value="license" className="mt-4">
              <Card className="glass-card p-6 space-y-5">
                {/* License card header */}
                <div className="flex items-center gap-2">
                  <FileText size={18} className="text-violet-300" />
                  <h4 className="font-semibold text-base">Product License</h4>
                </div>

                {/* Buyer trust text */}
                <div className="p-3 rounded-lg bg-violet-500/5 border border-violet-400/20">
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Buying this product gives you a license to <span className="text-foreground font-medium">use</span> it.
                    You do not get ownership of the seller's copyright.
                    The seller keeps copyright unless clearly stated otherwise.
                  </p>
                </div>

                {/* License details */}
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="flex items-center justify-between p-3 rounded-lg bg-foreground/5 border border-border">
                    <span className="text-sm text-muted-foreground">License Type</span>
                    <Badge variant="outline" className="capitalize">{product.licenseType}</Badge>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-foreground/5 border border-border">
                    <span className="text-sm text-muted-foreground">Commercial Use</span>
                    <Badge variant="outline" className={product.commercialUseAllowed ? 'text-emerald-300' : 'text-amber-300'}>
                      {product.commercialUseAllowed ? 'Yes' : 'No'}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-foreground/5 border border-border">
                    <span className="text-sm text-muted-foreground">Resale</span>
                    <Badge variant="outline" className="text-rose-300">Not allowed</Badge>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-foreground/5 border border-border">
                    <span className="text-sm text-muted-foreground">Redistribution</span>
                    <Badge variant="outline" className="text-rose-300">Not allowed</Badge>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-foreground/5 border border-border">
                    <span className="text-sm text-muted-foreground">Sharing download link</span>
                    <Badge variant="outline" className="text-rose-300">Not allowed</Badge>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-foreground/5 border border-border">
                    <span className="text-sm text-muted-foreground">Claim as your own</span>
                    <Badge variant="outline" className="text-rose-300">Not allowed</Badge>
                  </div>
                </div>

                {/* Refund policy */}
                {product.refundPolicy && (
                  <div>
                    <h4 className="font-semibold text-sm mb-1">Refund policy</h4>
                    <p className="text-sm text-muted-foreground">{product.refundPolicy}</p>
                  </div>
                )}

                {/* Buyer trust footer */}
                <div className="pt-3 border-t border-border">
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Preview helps you understand the product before purchase. Full files unlock after payment.
                    Your purchase gives you usage rights under the selected license, not ownership of the seller's copyright.
                  </p>
                </div>
              </Card>
            </TabsContent>

            <TabsContent value="reviews" className="mt-4">
              <Card className="glass-card p-6">
                {purchased && profile && (
                  <div className="mb-6 p-4 rounded-lg bg-violet-500/10 border border-violet-400/20">
                    <h4 className="font-semibold mb-3">Leave a review</h4>
                    <div className="mb-3">
                      <Label className="text-xs text-muted-foreground">Rating</Label>
                      <div className="flex items-center gap-3 mt-2">
                        <Slider
                          value={[newReview.rating]}
                          onValueChange={(v) => setNewReview((s) => ({ ...s, rating: v[0] }))}
                          min={1}
                          max={5}
                          step={1}
                          className="flex-1 max-w-xs"
                        />
                        <Stars rating={newReview.rating} />
                      </div>
                    </div>
                    <Textarea
                      value={newReview.comment}
                      onChange={(e) => setNewReview((s) => ({ ...s, comment: e.target.value }))}
                      placeholder="Share your honest experience with this product…"
                      className="glass"
                      rows={3}
                    />
                    <div className="flex justify-end mt-3">
                      <Button onClick={submitReview} disabled={reviewSubmitting || !newReview.comment.trim()}>
                        {reviewSubmitting ? 'Submitting…' : 'Submit review'}
                      </Button>
                    </div>
                  </div>
                )}
                {reviews.length === 0 ? (
                  <EmptyState title="No reviews yet" description="Be the first to review this product." icon="✍️" />
                ) : (
                  <ul className="space-y-4">
                    {reviews.map((r) => (
                      <li key={r.id} className="border-b border-border pb-4 last:border-0">
                        <div className="flex items-center gap-3">
                          <Avatar><AvatarFallback>{(r.buyerName || 'B').charAt(0)}</AvatarFallback></Avatar>
                          <div>
                            <p className="font-medium text-sm">{r.buyerName || 'Verified Buyer'}</p>
                            <Stars rating={r.rating} size={12} />
                          </div>
                          <span className="ml-auto text-xs text-muted-foreground">{new Date(r.createdAt).toLocaleDateString()}</span>
                        </div>
                        {r.comment && <p className="text-sm mt-2 text-foreground/90">{r.comment}</p>}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </TabsContent>

            <TabsContent value="faq" className="mt-4">
              <Card className="glass-card p-6 space-y-4">
                {[
                  { q: 'How do I download my files after purchase?', a: 'After purchase, your files appear in your buyer library. Click Download — a secure signed URL is generated server-side and the file is delivered to you. Signed URLs expire after 60 seconds for security.' },
                  { q: 'Can I get a refund?', a: 'Yes. Submit a refund request from your buyer dashboard. Our team reviews requests within 3 business days. Approved refunds reverse seller earnings and affiliate commissions automatically.' },
                  { q: 'Is my payment secure?', a: 'Yes. In production, payments are processed by Stripe. The purchase record is created only by a verified Stripe webhook — never by the frontend redirect. Your card data never touches FileVerse servers.' },
                  { q: 'Can I use this product commercially?', a: 'Check the License tab. Products marked "Commercial use allowed" can be used in commercial projects. Otherwise, the license is for personal use only.' },
                  { q: 'What if I find a copyright issue?', a: 'Use the "Report copyright issue" button on this page. Our trust & safety team reviews every claim and can take down infringing content.' },
                ].map((f, i) => (
                  <details key={i} className="group border-b border-border pb-3 last:border-0">
                    <summary className="cursor-pointer font-medium text-sm flex items-center justify-between">
                      {f.q}
                      <ChevronRight size={14} className="text-muted-foreground group-open:rotate-90 transition" />
                    </summary>
                    <p className="text-sm text-muted-foreground mt-2">{f.a}</p>
                  </details>
                ))}
              </Card>
            </TabsContent>
          </Tabs>
        </div>

        {/* RIGHT — buy box + seller */}
        <aside className="space-y-4">
          <Card className="glass-card p-6 sticky top-20">
            <div className="flex items-baseline justify-between mb-1">
              <div className="text-3xl font-bold">
                {product.isFree ? <span className="text-emerald-400">Free</span> : formatMoney(product.price, product.currency)}
              </div>
              {product.isFree && <Badge className="bg-emerald-500/20 text-emerald-300 border-0">No charge</Badge>}
            </div>
            <p className="text-xs text-muted-foreground mb-4">One-time payment • Lifetime access</p>

            {purchased ? (
              <Button className="w-full gap-2 mb-2" size="lg" onClick={() => navigate('/buyer')}>
                <CheckCircle2 size={16} /> Go to library
              </Button>
            ) : (
              <>
                {/* License agreement checkbox before checkout */}
                <label className="flex items-start gap-2.5 mb-3 p-3 rounded-lg bg-foreground/5 border border-border cursor-pointer hover:border-primary/30 transition">
                  <Checkbox
                    checked={licenseAgreed}
                    onCheckedChange={(v) => setLicenseAgreed(v === true)}
                    className="mt-0.5 flex-shrink-0"
                  />
                  <span className="text-xs text-muted-foreground leading-relaxed">
                    I agree to the product license terms. I understand that I may not resell, redistribute, upload, share, or claim the original product as my own.
                  </span>
                </label>
                {/* Seller Stripe readiness warning (Stripe mode only) */}
                {!sellerStripeReady && !product.isFree && (
                  <div className="mb-3 p-3 rounded-lg bg-amber-500/10 border border-amber-400/30 flex items-start gap-2">
                    <AlertCircle size={16} className="text-amber-400 mt-0.5 flex-shrink-0" />
                    <p className="text-xs text-amber-200 leading-relaxed">
                      This product is temporarily unavailable for purchase because the seller payout account is not ready.
                    </p>
                  </div>
                )}
                <Button
                  className="w-full gap-2 mb-2"
                  size="lg"
                  onClick={buy}
                  disabled={purchaseInProgress || !licenseAgreed || (!sellerStripeReady && !product.isFree)}
                >
                  {purchaseInProgress ? 'Processing…' : product.isFree ? 'Get for free' : 'Buy now'}
                </Button>
              </>
            )}

            <div className="flex gap-2 mb-4">
              <Button variant="outline" className="flex-1 gap-1" onClick={toggleWishlist}>
                <Heart size={14} className={wishlisted ? 'fill-rose-400 text-rose-400' : ''} /> {wishlisted ? 'Saved' : 'Save'}
              </Button>
              <Button variant="outline" className="flex-1 gap-1" onClick={() => {
                navigator.clipboard?.writeText(window.location.href)
                toast({ title: 'Link copied', description: 'Share this product with your audience.' })
              }}>
                <Share2 size={14} /> Share
              </Button>
            </div>

            {affiliateCode && (
              <p className="text-xs text-violet-300 bg-violet-500/10 border border-violet-400/20 rounded p-2 mb-4">
                You arrived via an affiliate link. The referrer will earn a commission if you purchase.
              </p>
            )}

            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-2">
                <Lock size={14} className="text-emerald-400 mt-0.5" />
                <span className="text-muted-foreground">Secure download via signed URL after purchase</span>
              </div>
              <div className="flex items-start gap-2">
                <FileText size={14} className="text-cyan-400 mt-0.5" />
                <span className="text-muted-foreground">License key issued automatically</span>
              </div>
              <div className="flex items-start gap-2">
                <ShieldCheck size={14} className="text-violet-400 mt-0.5" />
                <span className="text-muted-foreground">Refund eligible within policy window</span>
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-border">
              <Dialog open={showCopyright} onOpenChange={setShowCopyright}>
                <DialogTrigger asChild>
                  <Button variant="ghost" size="sm" className="text-rose-300 gap-1 p-0 h-auto">
                    <Flag size={12} /> Report copyright issue
                  </Button>
                </DialogTrigger>
                <CopyrightDialog
                  productId={product.id}
                  onClose={() => setShowCopyright(false)}
                  onSubmit={async (v) => {
                    try {
                      await apiPost('/api/copyright-claims', v)
                      toast({ title: 'Claim submitted', description: 'Our team will review it within 3 business days.' })
                      setShowCopyright(false)
                    } catch (e) {
                      toast({ title: 'Failed to submit', description: e instanceof Error ? e.message : 'Try again', variant: 'destructive' })
                    }
                  }}
                />
              </Dialog>
            </div>
          </Card>

          {/* Seller card */}
          {seller && (
            <Card className="glass-card p-5">
              <h4 className="text-sm font-semibold mb-3 flex items-center gap-2"><Store size={14} /> Seller</h4>
              <button
                onClick={() => navigate(`/store/${(seller as { storeSlug?: string }).storeSlug || ''}`)}
                className="flex items-center gap-3 w-full text-left hover:bg-foreground/5 -mx-2 px-2 py-2 rounded-lg transition"
              >
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center font-display text-lg fv-gradient-primary"
                >
                  {(seller as { storeName?: string }).storeName?.charAt(0) || 'S'}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <p className="font-semibold truncate">{(seller as { storeName?: string }).storeName}</p>
                    {seller.verificationStatus === 'verified' && <ShieldCheck size={14} className="text-cyan-400" />}
                  </div>
                  <p className="text-xs text-muted-foreground">{((seller as { totalSales?: number }).totalSales || 0)} sales</p>
                </div>
                <ChevronRight size={16} className="text-muted-foreground" />
              </button>
              <Button variant="outline" size="sm" className="w-full mt-3" onClick={() => navigate(`/store/${(seller as { storeSlug?: string }).storeSlug || ''}`)}>
                Visit store
              </Button>
            </Card>
          )}
        </aside>
      </div>

      {/* Related */}
      {related.length > 0 && (
        <section className="mt-12">
          <h3 className="text-xl font-bold mb-4">Related products</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {related.slice(0, 4).map((p) => (
              <ProductCard key={p.id} product={p} onClick={() => navigate(`/product/${p.slug}`)} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function CopyrightDialog({ productId, onSubmit, onClose }: { productId: string; onSubmit: (v: { productId: string; claimType: string; proofUrl: string; details: string }) => Promise<void>; onClose: () => void }) {
  const [claimType, setClaimType] = useState('Stolen PDF/book')
  const [proofUrl, setProofUrl] = useState('')
  const [details, setDetails] = useState('')

  return (
    <DialogContent className="max-w-lg">
      <DialogHeader>
        <DialogTitle>Report copyright issue</DialogTitle>
        <DialogDescription>
          Help us keep FileVerse safe. Provide proof so we can investigate. False claims may result in account action.
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-4 py-2">
        <div>
          <Label className="text-xs text-muted-foreground">Claim type</Label>
          <select
            value={claimType}
            onChange={(e) => setClaimType(e.target.value)}
            className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
          >
            {['Stolen PDF/book', 'Copied design asset', 'Pirated course', 'Unauthorized software/template', 'Trademark/logo misuse', 'Malware/scam', 'Other'].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <Label className="text-xs text-muted-foreground">Proof URL</Label>
          <Input value={proofUrl} onChange={(e) => setProofUrl(e.target.value)} placeholder="https://original-source.example.com" className="glass mt-1" />
        </div>
        <div>
          <Label className="text-xs text-muted-foreground">Details</Label>
          <Textarea value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Explain the issue clearly…" className="glass mt-1" rows={4} />
        </div>
      </div>
      <DialogFooter>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button onClick={() => onSubmit({ productId, claimType, proofUrl, details })} disabled={!details.trim()}>
          Submit claim
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}

function formatBytes(bytes: number): string {
  if (!bytes) return '—'
  const units = ['B', 'KB', 'MB', 'GB']
  let i = 0
  let n = bytes
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024
    i++
  }
  return `${n.toFixed(1)} ${units[i]}`
}
