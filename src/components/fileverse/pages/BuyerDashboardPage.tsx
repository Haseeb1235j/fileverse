'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/components/providers/AuthProvider'
import { PageHeader, EmptyState, ErrorState, Stars } from '@/components/fileverse/shared'
import { apiGet, apiPost } from '@/lib/apiClient'
import { formatMoney } from '@/lib/finance'
import type { Purchase, WishlistItem } from '@/lib/types'
import {
  ShoppingCart, Heart, FileText, KeyRound, Download, RefreshCw, Receipt, Store as StoreIcon, AlertCircle,
  LayoutDashboard, ChevronRight,
} from 'lucide-react'

interface Props {
  navigate: (to: string) => void
}

export function BuyerDashboardPage({ navigate }: Props) {
  const { profile, seller: sellerProfile, loading: authLoading } = useAuth()
  const { toast } = useToast()
  const [purchases, setPurchases] = useState<Purchase[] | null>(null)
  const [wishlist, setWishlist] = useState<WishlistItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [refundTarget, setRefundTarget] = useState<Purchase | null>(null)

  const load = async () => {
    setError(null)
    try {
      const [p, w] = await Promise.all([
        apiGet<{ purchases: Purchase[] }>('/api/purchases'),
        apiGet<{ items: WishlistItem[] }>('/api/wishlist'),
      ])
      setPurchases(p.purchases)
      setWishlist(w.items)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load')
    }
  }

  useEffect(() => {
    if (!authLoading && profile) load()
    if (!authLoading && !profile) navigate('/signin')
     
  }, [authLoading, profile?.id])

  if (authLoading) return <div className="max-w-7xl mx-auto px-6 py-12">Loading…</div>
  if (!profile) return null

  if (error) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16">
        <ErrorState message={error} onRetry={load} />
      </div>
    )
  }

  const ownedPurchases = (purchases || []).filter((p) => p.paymentStatus === 'paid')
  const refunded = (purchases || []).filter((p) => p.paymentStatus === 'refunded')
  const pendingRefunds = (purchases || []).filter((p) => p.refundRequest && p.refundRequest.status === 'open')

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <PageHeader
        title="My Library"
        subtitle={`Welcome back, ${profile.fullName || profile.email}.`}
        action={<Button variant="outline" onClick={load} className="gap-1"><RefreshCw size={14} /> Refresh</Button>}
      />

      {/* Prominent seller banner — shows immediately if the user is a seller */}
      {(profile.role === 'seller' || sellerProfile) && (
        <Card className="glass-card p-5 mb-6 border-violet-400/30 bg-gradient-to-r from-violet-500/10 via-fuchsia-500/5 to-cyan-500/10">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-500 to-cyan-500 flex items-center justify-center shadow-[0_0_20px_rgba(124,58,237,0.4)] flex-shrink-0">
              <StoreIcon size={24} className="text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-lg">You have a seller account</h3>
              <p className="text-sm text-muted-foreground mt-0.5">
                {sellerProfile ? (
                  <>Manage your store <span className="text-foreground font-medium">{sellerProfile.storeName}</span>, products, earnings, and payouts from the seller dashboard.</>
                ) : (
                  <>Manage your store, products, earnings, and payouts from the seller dashboard.</>
                )}
              </p>
            </div>
            <Button
              size="lg"
              className="gap-2 bg-gradient-to-r from-violet-600 to-cyan-600 hover:from-violet-500 hover:to-cyan-500 shadow-[0_0_20px_rgba(124,58,237,0.3)] hover:shadow-[0_0_28px_rgba(124,58,237,0.5)] transition-all flex-shrink-0"
              onClick={() => navigate('/seller')}
            >
              <LayoutDashboard size={16} /> Go to Seller Dashboard
              <ChevronRight size={16} />
            </Button>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
        <Card className="glass-card p-4">
          <ShoppingCart className="text-violet-300 mb-2" size={18} />
          <div className="text-2xl font-bold">{ownedPurchases.length}</div>
          <div className="text-xs text-muted-foreground">Purchased</div>
        </Card>
        <Card className="glass-card p-4">
          <Heart className="text-rose-300 mb-2" size={18} />
          <div className="text-2xl font-bold">{(wishlist || []).length}</div>
          <div className="text-xs text-muted-foreground">Wishlist</div>
        </Card>
        <Card className="glass-card p-4">
          <KeyRound className="text-cyan-300 mb-2" size={18} />
          <div className="text-2xl font-bold">{ownedPurchases.length}</div>
          <div className="text-xs text-muted-foreground">License keys</div>
        </Card>
        <Card className="glass-card p-4">
          <AlertCircle className="text-amber-300 mb-2" size={18} />
          <div className="text-2xl font-bold">{pendingRefunds.length}</div>
          <div className="text-xs text-muted-foreground">Pending refunds</div>
        </Card>
      </div>

      <Tabs defaultValue="purchases">
        <TabsList className="bg-card/50 flex-wrap">
          <TabsTrigger value="purchases" className="gap-1"><Download size={14} /> Purchases</TabsTrigger>
          <TabsTrigger value="wishlist" className="gap-1"><Heart size={14} /> Wishlist</TabsTrigger>
          <TabsTrigger value="licenses" className="gap-1"><KeyRound size={14} /> License keys</TabsTrigger>
          <TabsTrigger value="receipts" className="gap-1"><Receipt size={14} /> Receipts</TabsTrigger>
          <TabsTrigger value="refunds" className="gap-1"><AlertCircle size={14} /> Refunds</TabsTrigger>
          <TabsTrigger value="become-seller" className="gap-1"><StoreIcon size={14} /> Become a seller</TabsTrigger>
        </TabsList>

        {/* Purchases */}
        <TabsContent value="purchases" className="mt-6">
          {!purchases ? (
            <p className="text-muted-foreground">Loading…</p>
          ) : ownedPurchases.length === 0 ? (
            <EmptyState
              title="No purchases yet"
              description="Browse the marketplace and find your first digital product."
              action={<Button onClick={() => navigate('/marketplace')}>Browse marketplace</Button>}
              icon="🛒"
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {ownedPurchases.map((p) => (
                <Card key={p.id} className="glass-card p-4">
                  <div className="flex gap-4">
                    <div
                      className="w-20 h-20 rounded-lg flex-shrink-0"
                      style={{ background: p.product?.coverImageUrl?.startsWith('linear-gradient') ? p.product.coverImageUrl : 'linear-gradient(135deg,#312e81,#0e7490)' }}
                    />
                    <div className="flex-1 min-w-0">
                      <button
                        onClick={() => p.product && navigate(`/product/${p.product!.slug}`)}
                        className="font-semibold hover:text-primary line-clamp-1 text-left"
                      >
                        {p.product?.title || 'Product'}
                      </button>
                      <p className="text-xs text-muted-foreground">by {p.product?.seller?.storeName || '—'}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="outline" className="text-emerald-300">{formatMoney(p.amount, p.currency)}</Badge>
                        <span className="text-xs text-muted-foreground">{new Date(p.createdAt).toLocaleDateString()}</span>
                      </div>
                      <div className="flex gap-2 mt-3 flex-wrap">
                        <Button
                          size="sm"
                          className="gap-1"
                          onClick={async () => {
                            try {
                              const r = await apiPost<{ fileName: string; message: string; signedUrl: string | null; simulated: boolean }>(`/api/purchases/${p.id}/download`)
                              if (r.signedUrl) {
                                // Real signed URL (Supabase mode) — trigger the actual download
                                const a = document.createElement('a')
                                a.href = r.signedUrl
                                a.download = r.fileName || 'download'
                                document.body.appendChild(a)
                                a.click()
                                a.remove()
                                toast({ title: 'Downloading…', description: `${r.fileName} — link expires in 60 seconds.` })
                              } else {
                                toast({ title: 'Download ready', description: r.message })
                              }
                            } catch (e) {
                              toast({ title: 'Download failed', description: e instanceof Error ? e.message : '', variant: 'destructive' })
                            }
                          }}
                        >
                          <Download size={12} /> Download
                        </Button>
                        <Button size="sm" variant="outline" className="gap-1" onClick={() => openLicenseCertificate(p)}>
                          <FileText size={12} /> License Certificate
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setRefundTarget(p)}>
                          Request refund
                        </Button>
                      </div>
                      {/* Download warning */}
                      <div className="mt-2.5 p-2 rounded-lg bg-amber-500/5 border border-amber-400/20 flex items-start gap-2">
                        <AlertCircle size={12} className="text-amber-400 mt-0.5 flex-shrink-0" />
                        <p className="text-[11px] text-amber-200/80 leading-relaxed">
                          Your download is licensed to your account. Sharing, reselling, uploading, or redistributing the original file is not allowed.
                        </p>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
          {refunded.length > 0 && (
            <div className="mt-8">
              <h3 className="text-sm font-semibold text-muted-foreground mb-3">Refunded purchases</h3>
              <div className="space-y-2">
                {refunded.map((p) => (
                  <Card key={p.id} className="glass-card p-3 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">{p.product?.title || 'Product'}</p>
                      <p className="text-xs text-muted-foreground">{new Date(p.createdAt).toLocaleDateString()}</p>
                    </div>
                    <Badge variant="destructive">Refunded</Badge>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </TabsContent>

        {/* Wishlist */}
        <TabsContent value="wishlist" className="mt-6">
          {!wishlist ? (
            <p className="text-muted-foreground">Loading…</p>
          ) : wishlist.length === 0 ? (
            <EmptyState
              title="Wishlist is empty"
              description="Save products you're interested in."
              action={<Button onClick={() => navigate('/marketplace')}>Browse marketplace</Button>}
              icon="💜"
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {wishlist.map((w) => (
                <Card key={w.id} className="glass-card p-4">
                  <button onClick={() => navigate(`/product/${w.product.slug}`)} className="text-left w-full">
                    <div
                      className="aspect-[16/10] rounded-lg mb-3"
                      style={{ background: w.product.coverImageUrl?.startsWith('linear-gradient') ? w.product.coverImageUrl : 'linear-gradient(135deg,#312e81,#0e7490)' }}
                    />
                    <p className="font-semibold line-clamp-2">{w.product.title}</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      {w.product.isFree ? 'Free' : formatMoney(w.product.price, w.product.currency)}
                    </p>
                  </button>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* License keys */}
        <TabsContent value="licenses" className="mt-6">
          <Card className="glass-card">
            {ownedPurchases.length === 0 ? (
              <div className="p-6"><EmptyState title="No license keys yet" description="License keys are issued automatically after purchase." icon="🔑" /></div>
            ) : (
              <div className="divide-y divide-border">
                {ownedPurchases.map((p) => (
                  <div key={p.id} className="p-4 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{p.product?.title}</p>
                      <p className="text-xs text-muted-foreground">Issued {new Date(p.createdAt).toLocaleDateString()}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <code className="text-xs bg-white/5 px-2 py-1 rounded font-mono">
                        {p.licenseKey?.key || '—'}
                      </code>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          if (p.licenseKey?.key) {
                            navigator.clipboard?.writeText(p.licenseKey.key)
                            toast({ title: 'License key copied' })
                          }
                        }}
                      >
                        Copy
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </TabsContent>

        {/* Receipts */}
        <TabsContent value="receipts" className="mt-6">
          <Card className="glass-card">
            {ownedPurchases.length === 0 ? (
              <div className="p-6"><EmptyState title="No receipts yet" description="Receipts are issued after purchase." icon="🧾" /></div>
            ) : (
              <div className="divide-y divide-border">
                {ownedPurchases.map((p) => (
                  <div key={p.id} className="p-4 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{p.product?.title}</p>
                      <p className="text-xs text-muted-foreground">
                        Receipt {p.receipt?.receiptNo || p.receiptId} • {new Date(p.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-medium">{formatMoney(p.amount, p.currency)}</span>
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1"
                        onClick={() => openReceiptWindow(p)}
                      >
                        <Receipt size={12} /> View
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </TabsContent>

        {/* Refunds */}
        <TabsContent value="refunds" className="mt-6">
          <Card className="glass-card p-6">
            <h3 className="font-semibold mb-2">Refund requests</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Submit a refund request from the Purchases tab. Our team reviews within 3 business days.
            </p>
            {pendingRefunds.length === 0 ? (
              <EmptyState title="No active refund requests" icon="✅" />
            ) : (
              <div className="space-y-3">
                {pendingRefunds.map((p) => (
                  <div key={p.id} className="border border-border rounded-lg p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium">{p.product?.title}</p>
                      <Badge>Open</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Reason: {p.refundRequest?.reason}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </TabsContent>

        {/* Become seller */}
        <TabsContent value="become-seller" className="mt-6">
          <BecomeSellerCard navigate={navigate} />
        </TabsContent>
      </Tabs>

      {/* Refund dialog */}
      <Dialog open={!!refundTarget} onOpenChange={(o) => !o && setRefundTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request a refund</DialogTitle>
            <DialogDescription>
              Tell us why you're requesting a refund for &ldquo;{refundTarget?.product?.title}&rdquo;.
            </DialogDescription>
          </DialogHeader>
          <RefundForm
            onCancel={() => setRefundTarget(null)}
            onSubmit={async (reason, details) => {
              if (!refundTarget) return
              try {
                await apiPost(`/api/purchases/${refundTarget.id}/refund`, { reason, details })
                toast({ title: 'Refund requested', description: 'Our team will review within 3 business days.' })
                setRefundTarget(null)
                load()
              } catch (e) {
                toast({ title: 'Failed', description: e instanceof Error ? e.message : '', variant: 'destructive' })
              }
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}

function BecomeSellerCard({ navigate }: { navigate: (to: string) => void }) {
  const { profile } = useAuth()

  if (profile?.role === 'seller') {
    return (
      <Card className="glass-card p-8 text-center">
        <StoreIcon size={36} className="mx-auto text-violet-300 mb-3" />
        <h3 className="text-xl font-bold mb-2">You're already a seller!</h3>
        <p className="text-muted-foreground mb-5">Open your seller dashboard to manage products and earnings.</p>
        <Button onClick={() => navigate('/seller')}>Go to seller dashboard</Button>
      </Card>
    )
  }

  return (
    <Card className="glass-card p-8 text-center">
      <StoreIcon size={36} className="mx-auto text-violet-300 mb-3" />
      <h3 className="text-xl font-bold mb-2">Become a seller</h3>
      <p className="text-muted-foreground mb-5 max-w-md mx-auto">
        Set up your store and start selling digital products. Connect Stripe for payouts, create affiliate links, and reach buyers worldwide.
      </p>
      <Button
        size="lg"
        className="gap-2 bg-gradient-to-r from-violet-600 to-cyan-600 hover:from-violet-500 hover:to-cyan-500 shadow-[0_0_20px_rgba(124,58,237,0.3)]"
        onClick={() => navigate('/seller')}
      >
        <StoreIcon size={16} /> Start seller onboarding
        <ChevronRight size={16} />
      </Button>
    </Card>
  )
}

function RefundForm({ onSubmit, onCancel }: { onSubmit: (reason: string, details: string) => Promise<void>; onCancel: () => void }) {
  const [reason, setReason] = useState('')
  const [details, setDetails] = useState('')
  const [loading, setLoading] = useState(false)
  return (
    <div className="space-y-4 py-2">
      <div>
        <Label>Reason</Label>
        <select
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
        >
          <option value="">Select a reason…</option>
          <option value="Product not as described">Product not as described</option>
          <option value="Cannot download files">Cannot download files</option>
          <option value="Bought by mistake">Bought by mistake</option>
          <option value="Quality issues">Quality issues</option>
          <option value="Other">Other</option>
        </select>
      </div>
      <div>
        <Label>Details</Label>
        <Textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={4} className="glass mt-1" placeholder="Tell us more…" />
      </div>
      <DialogFooter>
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button
          disabled={!reason || loading}
          onClick={async () => {
            setLoading(true)
            await onSubmit(reason, details)
            setLoading(false)
          }}
        >
          {loading ? 'Submitting…' : 'Submit request'}
        </Button>
      </DialogFooter>
    </div>
  )
}

function openReceiptWindow(p: Purchase) {
  const html = `
    <!doctype html><html><head><meta charset="utf-8"><title>Receipt ${p.receipt?.receiptNo || ''}</title>
    <style>
      body{font-family:-apple-system,Segoe UI,Roboto,Inter,sans-serif;background:#0b0f1a;color:#e5e7eb;margin:0;padding:40px}
      .card{max-width:680px;margin:0 auto;background:#111827;border:1px solid #1f2937;border-radius:14px;padding:32px}
      h1{font-size:22px;margin:0 0 4px;color:#fff}
      .sub{color:#9ca3af;font-size:13px;margin-bottom:24px}
      table{width:100%;border-collapse:collapse;margin-top:12px}
      td{padding:10px 0;border-bottom:1px solid #1f2937;font-size:14px}
      td.r{text-align:right;font-variant-numeric:tabular-nums}
      .tot{font-weight:600;color:#fff;font-size:16px}
      .badge{display:inline-block;background:#312e81;color:#c7d2fe;padding:4px 10px;border-radius:999px;font-size:11px;letter-spacing:.06em;text-transform:uppercase}
    </style></head><body>
    <div class="card">
      <span class="badge">FileVerse Receipt</span>
      <h1 style="margin-top:12px">Receipt ${p.receipt?.receiptNo || p.receiptId || ''}</h1>
      <div class="sub">Issued ${new Date(p.createdAt).toLocaleString()}</div>
      <table>
        <tr><td>Buyer</td><td class="r">${p.receipt?.buyerName || ''}</td></tr>
        <tr><td>Seller</td><td class="r">${p.receipt?.sellerName || ''}</td></tr>
        <tr><td>Product</td><td class="r">${p.receipt?.productName || p.product?.title || ''}</td></tr>
        <tr><td>Amount</td><td class="r">${formatMoney(p.amount, p.currency)}</td></tr>
        <tr><td>Platform fee</td><td class="r">${formatMoney(p.platformFee, p.currency)}</td></tr>
        <tr><td>Seller earning</td><td class="r tot">${formatMoney(p.sellerEarning, p.currency)}</td></tr>
      </table>
      <p style="font-size:12px;color:#6b7280;margin-top:24px">This receipt was issued by FileVerse for a digital product purchase.</p>
    </div></body></html>`
  const w = window.open('', '_blank', 'width=720,height=720')
  if (w) {
    w.document.write(html)
    w.document.close()
  }
}

function openLicenseCertificate(p: Purchase) {
  const html = `
    <!doctype html><html><head><meta charset="utf-8"><title>License Certificate — ${p.product?.title || 'Product'}</title>
    <style>
      body{font-family:-apple-system,Segoe UI,Roboto,Inter,sans-serif;background:#0b0f1a;color:#e5e7eb;margin:0;padding:40px}
      .card{max-width:680px;margin:0 auto;background:#111827;border:1px solid #1f2937;border-radius:14px;padding:32px}
      h1{font-size:22px;margin:0 0 4px;color:#fff}
      .sub{color:#9ca3af;font-size:13px;margin-bottom:24px}
      .badge{display:inline-block;background:#312e81;color:#c7d2fe;padding:4px 10px;border-radius:999px;font-size:11px;letter-spacing:.06em;text-transform:uppercase}
      table{width:100%;border-collapse:collapse;margin-top:12px}
      td{padding:10px 0;border-bottom:1px solid #1f2937;font-size:14px}
      td.r{text-align:right;font-variant-numeric:tabular-nums}
      .warn{margin-top:24px;padding:14px;background:#1a0f0f;border:1px solid #7f1d1d;border-radius:8px;font-size:12px;color:#fca5a5}
      .key{font-family:monospace;font-size:12px;background:#0b0f1a;padding:8px 12px;border-radius:6px;border:1px solid #1f2937;word-break:break-all}
    </style></head><body>
    <div class="card">
      <span class="badge">FileVerse License Certificate</span>
      <h1 style="margin-top:12px">License Certificate</h1>
      <div class="sub">Licensed to ${p.receipt?.buyerName || 'Buyer'} • ${new Date(p.createdAt).toLocaleDateString()}</div>
      <table>
        <tr><td>Product</td><td class="r">${p.product?.title || '—'}</td></tr>
        <tr><td>Seller</td><td class="r">${p.receipt?.sellerName || '—'}</td></tr>
        <tr><td>Licensed to</td><td class="r">${p.receipt?.buyerName || '—'}</td></tr>
        <tr><td>Order ID</td><td class="r">${p.id}</td></tr>
        <tr><td>License Key</td><td class="r"><span class="key">${p.licenseKey?.key || '—'}</span></td></tr>
        <tr><td>License Type</td><td class="r">${p.product?.licenseType || 'personal'}</td></tr>
        <tr><td>Commercial Use</td><td class="r">${p.product?.commercialUseAllowed ? 'Yes' : 'No'}</td></tr>
        <tr><td>Resale / Redistribution</td><td class="r">Not allowed</td></tr>
        <tr><td>Sharing download link</td><td class="r">Not allowed</td></tr>
        <tr><td>Claiming as your own</td><td class="r">Not allowed</td></tr>
      </table>
      <div class="warn">
        This license grants usage rights only. Copyright remains with the seller.
        Sharing, reselling, uploading, or redistributing the original file is prohibited.
      </div>
    </div></body></html>`
  const w = window.open('', '_blank', 'width=720,height=720')
  if (w) {
    w.document.write(html)
    w.document.close()
  }
}
