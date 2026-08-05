'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/components/providers/AuthProvider'
import { PageHeader, EmptyState, ErrorState, BadgeTile } from '@/components/fileverse/shared'
import { SellerOnboardingForm } from '@/components/fileverse/pages/SellerOnboardingForm'
import { ProductBuilderStudio } from '@/components/fileverse/pages/ProductBuilderStudio'
import { apiGet, apiPost, apiPatch, parseTags, parseSocialLinks } from '@/lib/apiClient'
import { CATEGORIES } from '@/lib/categories'
import { formatMoney } from '@/lib/finance'
import type { Product, SellerProfile, AffiliateLink } from '@/lib/types'
import {
  Plus, CreditCard, TrendingUp, Wallet, Package, Link2, BarChart3, Store as StoreIcon,
  ShieldCheck, RefreshCw, Sparkles, Copy, Trash2, ExternalLink, AlertCircle,
  Send, CheckCircle2, Lock, FileText, Download,
} from 'lucide-react'

interface SellerStats {
  productCount: number
  approvedCount: number
  pendingCount: number
  draftCount: number
  grossSales: number
  platformFees: number
  netEarnings: number
  available: number
  pending: number
  refundedImpact: number
  disputedImpact: number
}

export function SellerDashboardPage({ navigate }: { navigate: (to: string) => void }) {
  const { profile, seller: authSeller, loading: authLoading, refresh } = useAuth()
  const { toast } = useToast()
  const [seller, setSeller] = useState<SellerProfile | null>(null)
  const [stats, setStats] = useState<SellerStats | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [affiliateLinks, setAffiliateLinks] = useState<AffiliateLink[]>([])
  const [payoutLogs, setPayoutLogs] = useState<Array<{ id: string; amount: number; status: string; reference: string | null; createdAt: string }>>([])
  const [trustScore, setTrustScore] = useState<{ score: number; refundRate: number; disputeRate: number; reportRate: number } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showProductForm, setShowProductForm] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [stripeConnecting, setStripeConnecting] = useState(false)
  const [stripeSyncing, setStripeSyncing] = useState(false)
  const [seeding, setSeeding] = useState(false)
  const [timedOut, setTimedOut] = useState(false)
  const [paymentMode, setPaymentMode] = useState<'demo' | 'stripe' | 'razorpay'>('demo')

  useEffect(() => {
    fetch('/api/payment-config', { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => setPaymentMode(d.mode || 'demo'))
      .catch(() => {})
  }, [])

  const load = async () => {
    setError(null)
    setLoading(true)
    setTimedOut(false)
    try {
      const d = await apiGet<{
        seller: SellerProfile | null
        stats?: SellerStats
        products?: Product[]
        payoutLogs?: Array<{ id: string; amount: number; status: string; reference: string | null; createdAt: string }>
        affiliateLinks?: AffiliateLink[]
        trustScore?: { score: number; refundRate: number; disputeRate: number; reportRate: number } | null
      }>('/api/sellers/me')
      setSeller(d.seller || null)
      // Only set dashboard data if seller exists
      if (d.seller) {
        setStats(d.stats || null)
        setProducts(d.products || [])
        setPayoutLogs(d.payoutLogs || [])
        setAffiliateLinks(d.affiliateLinks || [])
        setTrustScore(d.trustScore || null)
      }
    } catch (e) {
      // Don't treat 401 as an error — it means the user isn't logged in (handled by redirect)
      if (e instanceof Error && !e.message.includes('401') && !e.message.toLowerCase().includes('unauthorized')) {
        setError(e.message)
      }
    } finally {
      // ALWAYS finish loading — never leave loading=true forever
      setLoading(false)
    }
  }

  // DEV-only logging
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') {
      console.log('[SellerDashboard]', {
        authLoading,
        email: profile?.email,
        role: profile?.role,
        profileLoaded: !!profile,
        authSellerLoaded: !!authSeller,
        localSellerLoaded: !!seller,
        loading,
        timedOut,
      })
    }
  }, [authLoading, profile, authSeller, seller, loading, timedOut])

  // 10-second safety timeout — never load forever
  useEffect(() => {
    if (!loading && !authLoading) return
    const t = setTimeout(() => {
      setTimedOut(true)
      setLoading(false)
    }, 10000)
    return () => clearTimeout(t)
  }, [loading, authLoading])

  useEffect(() => {
    if (authLoading) return // wait for auth to finish
    if (!profile) {
      navigate('/signin')
      return
    }
    // User exists — try to load seller data (works for both 'seller' role and buyers who might have a seller profile)
    load()
  }, [authLoading, profile?.id])

  // STATE 1: Auth still loading
  if (authLoading) {
    return <div className="max-w-7xl mx-auto px-6 py-12">Loading…</div>
  }

  // STATE 2: No user (should have been redirected, but guard anyway)
  if (!profile) return null

  // STATE 3: Timed out — show recovery card
  if (timedOut && loading) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-16">
        <Card className="glass-card p-8 text-center">
          <AlertCircle size={36} className="mx-auto text-amber-400 mb-3" />
          <h2 className="text-xl font-bold mb-2">Seller dashboard could not finish loading</h2>
          <p className="text-muted-foreground mb-6">
            Your account is logged in, but seller profile data did not load. Try repairing your seller profile or go back to your profile page.
          </p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            <Button onClick={load}>Retry</Button>
            <Button variant="outline" onClick={() => load()}>Repair Seller Profile</Button>
            <Button variant="ghost" onClick={() => navigate('/profile')}>Go to Profile</Button>
          </div>
        </Card>
      </div>
    )
  }

  // Use whichever seller object we have
  const activeSeller = seller || authSeller

  // STATE 4: User exists but no seller profile → show onboarding form
  if (!activeSeller) {
    return (
      <SellerOnboardingForm
        navigate={navigate}
        onCreated={load}
        defaultEmail={profile.email}
      />
    )
  }

  // STATE 5: Error loading dashboard data
  if (error) {
    return <div className="max-w-3xl mx-auto px-6 py-16"><ErrorState message={error} onRetry={load} /></div>
  }

  // STATE 6: Dashboard data still loading (but seller profile exists)
  if (loading) {
    return <div className="max-w-7xl mx-auto px-6 py-12">Loading seller dashboard…</div>
  }

  const stripeActive = activeSeller.stripeChargesEnabled

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <PageHeader
        title={activeSeller.storeName}
        subtitle={`Seller dashboard • ${activeSeller.storeSlug}`}
        action={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => navigate(`/store/${activeSeller.storeSlug}`)} className="gap-1">
              <ExternalLink size={14} /> View store
            </Button>
            <Button onClick={load} variant="outline" className="gap-1"><RefreshCw size={14} /> Refresh</Button>
          </div>
        }
      />

      {/* Payouts status banner — honest per active payment provider */}
      {paymentMode === 'razorpay' ? (
        <Card className="glass-card p-4 mb-6 border-amber-400/30 bg-amber-500/5">
          <div className="flex items-start gap-3">
            <AlertCircle size={18} className="text-amber-400 mt-0.5" />
            <div>
              <p className="font-medium text-amber-200 text-sm">Payouts not enabled yet</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Buyers can purchase your products and your earnings are recorded (you keep 85%),
                but automatic seller payouts are not live yet. Payouts will open once Razorpay Route
                / linked accounts are set up. Your recorded balance is shown below.
              </p>
            </div>
          </div>
        </Card>
      ) : paymentMode === 'stripe' && !stripeActive ? (
        <Card className="glass-card p-4 mb-6 border-amber-400/30 bg-amber-500/5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex items-start gap-3 flex-1">
              <AlertCircle size={18} className="text-amber-400 mt-0.5" />
              <div>
                <p className="font-medium text-amber-200 text-sm">Stripe Connect not connected</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  You can draft and submit products, but real checkout is blocked until Stripe is connected.
                  Connect Stripe Connect Express to receive payouts.
                </p>
              </div>
            </div>
            <Button
              onClick={async () => {
                setStripeConnecting(true)
                try {
                  await apiPost('/api/sellers/me/stripe-onboarding')
                  await refresh()
                  toast({ title: 'Stripe connected (demo)', description: 'In production, this redirects to Stripe Express onboarding.' })
                } catch (e) {
                  toast({ title: 'Failed', description: e instanceof Error ? e.message : '', variant: 'destructive' })
                } finally {
                  setStripeConnecting(false)
                }
              }}
              disabled={stripeConnecting}
              className="gap-1 whitespace-nowrap"
            >
              <CreditCard size={14} /> {stripeConnecting ? 'Connecting…' : 'Connect Stripe'}
            </Button>
          </div>
        </Card>
      ) : null}

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <BadgeTile icon={<Wallet size={18} />} label="Net earnings" value={formatMoney(stats?.netEarnings || 0)} accent="primary" />
        <BadgeTile icon={<TrendingUp size={18} />} label="Gross sales" value={formatMoney(stats?.grossSales || 0)} accent="emerald" />
        <BadgeTile icon={<CreditCard size={18} />} label="Available" value={formatMoney(stats?.available || 0)} accent="accent" />
        <BadgeTile icon={<Package size={18} />} label="Products" value={stats?.productCount || 0} accent="amber" />
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="bg-card/50 flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="products">Products</TabsTrigger>
          <TabsTrigger value="earnings">Earnings</TabsTrigger>
          <TabsTrigger value="payouts">Payouts</TabsTrigger>
          <TabsTrigger value="affiliate">Affiliate</TabsTrigger>
          <TabsTrigger value="branding">Store branding</TabsTrigger>
          <TabsTrigger value="trust">Trust & safety</TabsTrigger>
        </TabsList>

        {/* Overview */}
        <TabsContent value="overview" className="mt-6">
          {/* How selling works — step-by-step guide */}
          <Card className="glass-card p-6 mb-4 border-violet-400/20">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold flex items-center gap-2">
                <Sparkles size={16} className="text-violet-300" /> How selling works
              </h3>
              <Button size="sm" onClick={() => { setEditingProduct(null); setShowProductForm(true) }} className="gap-1.5 bg-gradient-to-r from-violet-600 to-cyan-600 hover:from-violet-500 hover:to-cyan-500 shadow-[0_0_16px_rgba(124,58,237,0.3)]">
                <Plus size={14} /> Add a product
              </Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              {[
                { n: '1', icon: <Plus size={18} />, title: 'Create product', desc: 'Fill in title, description, price, and category.', color: 'from-violet-500/20 to-violet-500/5 text-violet-300' },
                { n: '2', icon: <Send size={18} />, title: 'Submit for review', desc: 'Our team checks it for safety and quality.', color: 'from-amber-500/20 to-amber-500/5 text-amber-300' },
                { n: '3', icon: <CheckCircle2 size={18} />, title: 'Get approved', desc: 'Once approved, it goes live in the marketplace.', color: 'from-emerald-500/20 to-emerald-500/5 text-emerald-300' },
                { n: '4', icon: <TrendingUp size={18} />, title: 'Start earning', desc: 'Buyers purchase, you earn. Payouts via Stripe.', color: 'from-cyan-500/20 to-cyan-500/5 text-cyan-300' },
              ].map((s, i) => (
                <div key={s.n} className="relative">
                  {i < 3 && (
                    <div className="hidden sm:block absolute top-6 -right-2 w-4 h-px bg-gradient-to-r from-border to-transparent z-10" />
                  )}
                  <div className={`inline-flex p-2 rounded-lg bg-gradient-to-br ${s.color} mb-2`}>
                    {s.icon}
                  </div>
                  <div className="text-xs font-medium text-muted-foreground mb-0.5">Step {s.n}</div>
                  <h4 className="font-semibold text-sm">{s.title}</h4>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{s.desc}</p>
                </div>
              ))}
            </div>
          </Card>

          <div className="grid lg:grid-cols-2 gap-4">
            <Card className="glass-card p-6">
              <h3 className="font-semibold mb-3">Sales summary</h3>
              <div className="space-y-2 text-sm">
                <Row label="Gross sales" value={formatMoney(stats?.grossSales || 0)} />
                <Row label="Platform fees (15%)" value={`- ${formatMoney(stats?.platformFees || 0)}`} />
                <Row label="Net earnings" value={formatMoney(stats?.netEarnings || 0)} bold />
                <hr className="border-border" />
                <Row label="Available for payout" value={formatMoney(stats?.available || 0)} />
                <Row label="Pending" value={formatMoney(stats?.pending || 0)} />
                <Row label="Refund impact" value={`- ${formatMoney(stats?.refundedImpact || 0)}`} />
                <Row label="Dispute impact" value={`- ${formatMoney(stats?.disputedImpact || 0)}`} />
              </div>
            </Card>
            <Card className="glass-card p-6">
              <h3 className="font-semibold mb-3">Product breakdown</h3>
              <div className="space-y-2 text-sm">
                <Row label="Total products" value={stats?.productCount || 0} />
                <Row label="Approved" value={stats?.approvedCount || 0} />
                <Row label="Pending review" value={stats?.pendingCount || 0} />
                <Row label="Drafts" value={stats?.draftCount || 0} />
              </div>
              <div className="mt-4 pt-4 border-t border-border">
                <Button size="sm" onClick={() => { setEditingProduct(null); setShowProductForm(true) }} className="gap-1">
                  <Plus size={14} /> New product
                </Button>
              </div>
            </Card>
          </div>
        </TabsContent>

        {/* Products */}
        <TabsContent value="products" className="mt-6">
          <div className="flex justify-between mb-4 flex-wrap gap-2">
            <h3 className="font-semibold">Your products</h3>
            <div className="flex gap-2">
              {/* Seed button — visible to all sellers in demo/dev mode, and to the main seller account in production */}
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1"
                  disabled={seeding}
                  onClick={async () => {
                    setSeeding(true)
                    try {
                      const res = await apiPost<{ created: number; skipped: number; message: string }>('/api/products/seed', {})
                      toast({ title: 'Products seeded', description: res.message })
                      load()
                    } catch (e) {
                      toast({ title: 'Seeding failed', description: e instanceof Error ? e.message : '', variant: 'destructive' })
                    } finally {
                      setSeeding(false)
                    }
                  }}
                >
                  <Sparkles size={14} /> {seeding ? 'Seeding…' : 'Seed My Products'}
                </Button>
              <Button size="sm" onClick={() => { setEditingProduct(null); setShowProductForm(true) }} className="gap-1">
                <Plus size={14} /> New product
              </Button>
            </div>
          </div>
          {products.length === 0 ? (
            <EmptyState
              title="No products yet"
              description="Upload your first digital product to start selling."
              action={<Button onClick={() => { setEditingProduct(null); setShowProductForm(true) }}>Create product</Button>}
              icon="📦"
            />
          ) : (
            <Card className="glass-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-xs text-muted-foreground border-b border-border">
                    <tr>
                      <th className="text-left p-3">Product</th>
                      <th className="text-left p-3">Category</th>
                      <th className="text-right p-3">Price</th>
                      <th className="text-center p-3">Sales</th>
                      <th className="text-center p-3">Status</th>
                      <th className="text-right p-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => (
                      <tr key={p.id} className="border-b border-border/50 hover:bg-white/5">
                        <td className="p-3">
                          <button onClick={() => navigate(`/product/${p.slug}`)} className="font-medium hover:text-primary text-left line-clamp-1">
                            {p.title}
                          </button>
                          <p className="text-xs text-muted-foreground">{p.productType}</p>
                        </td>
                        <td className="p-3">{p.category}</td>
                        <td className="p-3 text-right">{p.isFree ? 'Free' : formatMoney(p.price, p.currency)}</td>
                        <td className="p-3 text-center">{p.salesCount}</td>
                        <td className="p-3 text-center">
                          <StatusBadge status={p.status} />
                        </td>
                        <td className="p-3 text-right">
                          <div className="flex gap-1 justify-end">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => { setEditingProduct(p); setShowProductForm(true) }}
                            >
                              Edit
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => navigate(`/product/${p.slug}`)}>
                              View
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </TabsContent>

        {/* Earnings */}
        <TabsContent value="earnings" className="mt-6">
          <Card className="glass-card p-6">
            <h3 className="font-semibold mb-4">Sales statement</h3>
            <div className="space-y-2 text-sm">
              <Row label="Gross sales" value={formatMoney(stats?.grossSales || 0)} />
              <Row label="Platform fees" value={`- ${formatMoney(stats?.platformFees || 0)}`} />
              <Row label="Net earnings" value={formatMoney(stats?.netEarnings || 0)} bold />
            </div>
            <div className="mt-4 pt-4 border-t border-border">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const w = window.open('', '_blank', 'width=820,height=720')
                  if (w) {
                    w.document.write(`<html><head><title>Seller statement — ${activeSeller.storeName}</title>
                    <style>body{font-family:-apple-system,sans-serif;background:#0b0f1a;color:#e5e7eb;padding:32px}.c{max-width:780px;margin:auto;background:#111827;border:1px solid #1f2937;border-radius:14px;padding:28px}table{width:100%;border-collapse:collapse;font-size:13px}td,th{padding:8px;border-bottom:1px solid #1f2937;text-align:left}th{color:#9ca3af;text-transform:uppercase;font-size:11px}h1{color:#fff}</style></head><body>
                    <div class="c"><h1>Sales statement — ${activeSeller.storeName}</h1>
                    <p style="color:#9ca3af;font-size:12px">Period: All time</p>
                    <table><tr><td>Gross sales</td><td style="text-align:right">${formatMoney(stats?.grossSales || 0)}</td></tr>
                    <tr><td>Platform fees</td><td style="text-align:right">- ${formatMoney(stats?.platformFees || 0)}</td></tr>
                    <tr><td><b>Net earnings</b></td><td style="text-align:right"><b>${formatMoney(stats?.netEarnings || 0)}</b></td></tr></table>
                    </div></body></html>`)
                    w.document.close()
                  }
                }}
              >
                Download statement (HTML)
              </Button>
            </div>
          </Card>
        </TabsContent>

        {/* Payouts */}
        <TabsContent value="payouts" className="mt-6">
          {/* Stripe Connect status card */}
          <Card className="glass-card p-5 mb-4 border-violet-400/20">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold flex items-center gap-2"><CreditCard size={16} className="text-violet-300" /> Stripe Connect Status</h3>
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5"
                disabled={stripeSyncing}
                onClick={async () => {
                  setStripeSyncing(true)
                  try {
                    const res = await fetch('/api/sellers/me/stripe-sync', { method: 'POST', credentials: 'include' })
                    const data = await res.json()
                    if (res.ok) {
                      toast({ title: 'Stripe status refreshed', description: data.message || `Status: ${data.accountStatus || 'synced'}` })
                      load()
                    } else {
                      toast({ title: 'Sync failed', description: data.error || '', variant: 'destructive' })
                    }
                  } catch {
                    toast({ title: 'Sync failed', variant: 'destructive' })
                  } finally {
                    setStripeSyncing(false)
                  }
                }}
              >
                {stripeSyncing ? <><div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> Syncing…</> : <><RefreshCw size={14} /> Refresh Status</>}
              </Button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-2.5 rounded-lg bg-white/5 border border-border">
                <p className="text-xs text-muted-foreground">Status</p>
                <Badge variant="outline" className={`mt-1 capitalize ${activeSeller.stripeAccountStatus === 'connected' || activeSeller.stripeAccountStatus === 'active' ? 'text-emerald-300' : activeSeller.stripeAccountStatus === 'pending' ? 'text-amber-300' : 'text-rose-300'}`}>
                  {activeSeller.stripeAccountStatus || 'not_connected'}
                </Badge>
              </div>
              <div className="p-2.5 rounded-lg bg-white/5 border border-border">
                <p className="text-xs text-muted-foreground">Charges</p>
                <p className="text-sm font-medium mt-0.5">{activeSeller.stripeChargesEnabled ? '✓ Enabled' : '✗ Disabled'}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-white/5 border border-border">
                <p className="text-xs text-muted-foreground">Payouts</p>
                <p className="text-sm font-medium mt-0.5">{activeSeller.stripePayoutsEnabled ? '✓ Enabled' : '✗ Disabled'}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-white/5 border border-border">
                <p className="text-xs text-muted-foreground">Details</p>
                <p className="text-sm font-medium mt-0.5">{activeSeller.stripeDetailsSubmitted ? '✓ Submitted' : '✗ Pending'}</p>
              </div>
            </div>
            {activeSeller.stripeLastSyncedAt && (
              <p className="text-xs text-muted-foreground mt-3">Last synced: {new Date(activeSeller.stripeLastSyncedAt).toLocaleString()}</p>
            )}
            {!activeSeller.stripeChargesEnabled && (
              <div className="mt-3 p-2.5 rounded-lg bg-amber-500/5 border border-amber-400/20">
                <p className="text-xs text-amber-200/80">
                  Your products can be listed, but buyers cannot purchase paid products until Stripe payouts are ready.
                </p>
              </div>
            )}
          </Card>

          {/* Payout history */}
          <Card className="glass-card p-6">
            <h3 className="font-semibold mb-4">Payout history</h3>
            {payoutLogs.length === 0 ? (
              <EmptyState title="No payouts yet" description="Payouts appear here after admin processes them." icon="💸" />
            ) : (
              <div className="space-y-2">
                {payoutLogs.map((p) => (
                  <div key={p.id} className="flex items-center justify-between border border-border rounded-lg p-3">
                    <div>
                      <p className="text-sm font-medium">{formatMoney(p.amount)}</p>
                      <p className="text-xs text-muted-foreground">{new Date(p.createdAt).toLocaleString()} • {p.reference || '—'}</p>
                    </div>
                    <Badge variant="outline">{p.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </TabsContent>

        {/* Affiliate */}
        <TabsContent value="affiliate" className="mt-6">
          <AffiliateManager links={affiliateLinks} products={products} onReload={load} />
        </TabsContent>

        {/* Branding */}
        <TabsContent value="branding" className="mt-6">
          <BrandingForm seller={activeSeller} onSaved={refresh} />
        </TabsContent>

        {/* Trust & Safety */}
        <TabsContent value="trust" className="mt-6">
          <Card className="glass-card p-6">
            <h3 className="font-semibold mb-3 flex items-center gap-2"><ShieldCheck size={16} /> Trust score</h3>
            {trustScore ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="text-3xl font-bold">{trustScore.score}</div>
                  <div className="text-xs text-muted-foreground">/ 100</div>
                </div>
                <div className="space-y-2 text-sm">
                  <Row label="Refund rate" value={`${(trustScore.refundRate * 100).toFixed(1)}%`} />
                  <Row label="Dispute rate" value={`${(trustScore.disputeRate * 100).toFixed(1)}%`} />
                  <Row label="Report rate" value={`${(trustScore.reportRate * 100).toFixed(1)}%`} />
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No trust score yet.</p>
            )}
            <hr className="border-border my-4" />
            <h4 className="text-sm font-semibold mb-2">Safety checklist</h4>
            <ul className="text-xs text-muted-foreground space-y-1">
              {[
                'Add a clear cover image and preview file',
                'Write a description of at least 120 characters',
                'Add at least 3 tags',
                'Connect Stripe for payouts',
                'Provide a contact email for buyers',
              ].map((s) => (
                <li key={s} className="flex items-start gap-2">
                  <span className="text-emerald-400">✓</span> {s}
                </li>
              ))}
            </ul>
          </Card>

          {/* Product Protection card */}
          <Card className="glass-card p-6 mt-4 border-violet-400/20">
            <h3 className="font-semibold mb-3 flex items-center gap-2"><ShieldCheck size={16} className="text-violet-300" /> Product Protection</h3>
            <div className="grid sm:grid-cols-2 gap-3 mb-4">
              {[
                { icon: <Lock size={14} />, label: 'Secure signed downloads' },
                { icon: <FileText size={14} />, label: 'License agreement before checkout' },
                { icon: <CheckCircle2 size={14} />, label: 'Buyer license certificate' },
                { icon: <Download size={14} />, label: 'Download logs' },
                { icon: <AlertCircle size={14} />, label: 'Misuse reporting' },
                { icon: <ShieldCheck size={14} />, label: 'Admin enforcement' },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-2 p-2.5 rounded-lg bg-white/5 border border-border">
                  <span className="text-emerald-400">{item.icon}</span>
                  <span className="text-sm">{item.label}</span>
                </div>
              ))}
            </div>
            <div className="p-3 rounded-lg bg-amber-500/5 border border-amber-400/20">
              <p className="text-xs text-amber-200/80 leading-relaxed">
                No marketplace can fully stop copying after a digital file is downloaded. FileVerse helps protect sellers with license terms, secure downloads, buyer-specific proof, download logs, and reporting tools.
              </p>
            </div>
          </Card>
        </TabsContent>
      </Tabs>

      {/* New product dialog — Product Builder Studio */}
      {showProductForm && (
        <ProductBuilderStudio
          onClose={() => { setShowProductForm(false); setEditingProduct(null) }}
          onSaved={() => {
            setShowProductForm(false)
            setEditingProduct(null)
            load()
            toast({ title: 'Product saved' })
          }}
          editingProduct={editingProduct}
          storeName={activeSeller?.storeName}
        />
      )}
    </div>
  )
}

function Row({ label, value, bold }: { label: string; value: React.ReactNode; bold?: boolean }) {
  return (
    <div className={`flex items-center justify-between ${bold ? 'font-semibold text-base' : ''}`}>
      <span className="text-muted-foreground">{label}</span>
      <span className="font-mono">{value}</span>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { variant: 'default' | 'secondary' | 'destructive' | 'outline'; className?: string }> = {
    approved: { variant: 'default', className: 'bg-emerald-500/20 text-emerald-300 border-0' },
    pending: { variant: 'secondary', className: 'bg-amber-500/20 text-amber-300 border-0' },
    rejected: { variant: 'destructive' },
    suspended: { variant: 'destructive' },
    draft: { variant: 'outline' },
  }
  const m = map[status] || { variant: 'outline' as const }
  return <Badge variant={m.variant} className={m.className}>{status}</Badge>
}

function AffiliateManager({ links, products, onReload }: { links: AffiliateLink[]; products: Product[]; onReload: () => Promise<void> }) {
  const { toast } = useToast()
  const [selectedProduct, setSelectedProduct] = useState('')
  const [commission, setCommission] = useState(10)
  const [creating, setCreating] = useState(false)

  return (
    <Card className="glass-card p-6">
      <h3 className="font-semibold mb-4">Affiliate program</h3>
      <div className="grid sm:grid-cols-[1fr_auto_auto] gap-2 mb-6">
        <Select value={selectedProduct} onValueChange={setSelectedProduct}>
          <SelectTrigger className="glass"><SelectValue placeholder="Select product…" /></SelectTrigger>
          <SelectContent>
            {products.map((p) => (
              <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          type="number"
          min={1}
          max={50}
          value={commission}
          onChange={(e) => setCommission(Math.max(1, Math.min(50, Number(e.target.value))))}
          className="glass w-24"
        />
        <Button
          disabled={!selectedProduct || creating}
          onClick={async () => {
            setCreating(true)
            try {
              await apiPost('/api/affiliate/links', { productId: selectedProduct, commissionPercent: commission })
              await onReload()
              toast({ title: 'Affiliate link created' })
            } catch (e) {
              toast({ title: 'Failed', description: e instanceof Error ? e.message : '', variant: 'destructive' })
            } finally {
              setCreating(false)
            }
          }}
          className="gap-1"
        >
          <Plus size={14} /> Create
        </Button>
      </div>

      {links.length === 0 ? (
        <EmptyState title="No affiliate links yet" description="Create links to let promoters earn commission on sales." icon="🔗" />
      ) : (
        <div className="space-y-2">
          {links.map((l) => {
            const url = `${window.location.origin}/#/product/${l.product?.slug || ''}?ref=${l.code}`
            return (
              <div key={l.id} className="border border-border rounded-lg p-3">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{l.product?.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {l.commissionPercent}% commission • {l.totalClicks || 0} clicks • {l.totalConversions || 0} conversions • {(l.totalCommission || 0).toFixed(2)} earned
                    </p>
                    <code className="text-[10px] bg-white/5 px-2 py-1 rounded mt-1 inline-block break-all">{url}</code>
                  </div>
                  <div className="flex gap-1 flex-shrink-0">
                    <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard?.writeText(url); toast({ title: 'Link copied' }) }}>
                      <Copy size={12} />
                    </Button>
                    <Button size="sm" variant="ghost" className="text-rose-300" onClick={async () => {
                      try {
                        await apiPatch(`/api/affiliate/links/${l.id}`, { status: 'suspended' })
                        await onReload()
                      } catch (e) {
                        toast({ title: 'Failed', variant: 'destructive' })
                      }
                    }}>
                      <Trash2 size={12} />
                    </Button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}

function BrandingForm({ seller, onSaved }: { seller: SellerProfile; onSaved: () => Promise<void> }) {
  const { toast } = useToast()
  const [storeName, setStoreName] = useState(seller.storeName)
  const [storeSlug, setStoreSlug] = useState(seller.storeSlug)
  const [storeDescription, setStoreDescription] = useState(seller.storeDescription || '')
  const [bio, setBio] = useState(seller.bio || '')
  const [contactEmail, setContactEmail] = useState(seller.contactEmail || '')
  const [bannerGradient, setBannerGradient] = useState(seller.bannerGradient || '')
  const [socialLinks, setSocialLinks] = useState<Record<string, string>>(parseSocialLinks(seller.socialLinks))
  const [saving, setSaving] = useState(false)

  const presets = [
    'linear-gradient(135deg,#6d28d9 0%,#0891b2 100%)',
    'linear-gradient(135deg,#db2777 0%,#9333ea 100%)',
    'linear-gradient(135deg,#16a34a 0%,#0891b2 100%)',
    'linear-gradient(135deg,#f59e0b 0%,#dc2626 100%)',
    'linear-gradient(135deg,#0ea5e9 0%,#22d3ee 100%)',
  ]

  return (
    <Card className="glass-card p-6 space-y-4">
      <h3 className="font-semibold">Store branding</h3>
      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <Label>Store name</Label>
          <Input value={storeName} onChange={(e) => setStoreName(e.target.value)} className="glass mt-1" />
        </div>
        <div>
          <Label>Store URL</Label>
          <Input value={storeSlug} onChange={(e) => setStoreSlug(e.target.value)} className="glass mt-1" />
        </div>
      </div>
      <div>
        <Label>Description</Label>
        <Textarea value={storeDescription} onChange={(e) => setStoreDescription(e.target.value)} rows={2} className="glass mt-1" />
      </div>
      <div>
        <Label>Bio</Label>
        <Textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={2} className="glass mt-1" />
      </div>
      <div>
        <Label>Contact email</Label>
        <Input value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} className="glass mt-1" />
        <p className="text-xs text-muted-foreground mt-1">Leave empty to hide the contact button on your store.</p>
      </div>
      <div>
        <Label>Banner gradient</Label>
        <div className="flex flex-wrap gap-2 mt-2">
          {presets.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setBannerGradient(g)}
              className={`w-12 h-12 rounded-lg ${bannerGradient === g ? 'ring-2 ring-primary' : ''}`}
              style={{ background: g }}
            />
          ))}
        </div>
      </div>
      <div>
        <Label>Social links</Label>
        <div className="space-y-2 mt-1">
          {['twitter', 'website', 'instagram', 'youtube'].map((k) => (
            <Input
              key={k}
              value={socialLinks[k] || ''}
              onChange={(e) => setSocialLinks((s) => ({ ...s, [k]: e.target.value }))}
              placeholder={`${k} URL`}
              className="glass"
            />
          ))}
        </div>
      </div>
      <Button
        disabled={saving}
        onClick={async () => {
          setSaving(true)
          try {
            await apiPatch('/api/sellers/me', {
              storeName, storeSlug, storeDescription, bio, contactEmail, bannerGradient, socialLinks,
            })
            await onSaved()
            toast({ title: 'Store updated' })
          } catch (e) {
            toast({ title: 'Failed', description: e instanceof Error ? e.message : '', variant: 'destructive' })
          } finally {
            setSaving(false)
          }
        }}
      >
        {saving ? 'Saving…' : 'Save changes'}
      </Button>
    </Card>
  )
}

