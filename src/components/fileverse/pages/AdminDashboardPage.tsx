'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Switch } from '@/components/ui/switch'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/components/providers/AuthProvider'
import { PageHeader, EmptyState, ErrorState } from '@/components/fileverse/shared'
import { apiGet, apiPost, apiPatch } from '@/lib/apiClient'
import { formatMoney } from '@/lib/finance'
import type { Product, SellerProfile } from '@/lib/types'
import {
  Shield, Package, AlertCircle, Flag, Scale, CreditCard, BarChart3, Users,
  CheckCircle2, XCircle, RotateCcw, FileDown, Lock, Unlock, MessageSquare,
} from 'lucide-react'

interface OverviewData {
  counts: {
    products: number; approved: number; pending: number; sellers: number; buyers: number;
    purchases: number; paid: number; refunded: number; refundRequests: number; disputes: number;
    copyrightClaims: number; reports: number; affiliateLinks: number;
  }
  revenue: { grossVolume: number; platformRevenue: number }
}

export function AdminDashboardPage({ navigate }: { navigate: (to: string) => void }) {
  const { profile, loading: authLoading } = useAuth()
  const { toast } = useToast()
  const [overview, setOverview] = useState<OverviewData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState('overview')

  const loadOverview = async () => {
    try {
      const d = await apiGet<OverviewData>('/api/admin/overview')
      setOverview(d)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load admin')
    }
  }

  useEffect(() => {
    if (!authLoading && profile) {
      if (profile.role !== 'admin') {
        return
      }
      loadOverview()
    }
    if (!authLoading && !profile) navigate('/signin')
     
  }, [authLoading, profile?.id])

  if (authLoading) return <div className="max-w-7xl mx-auto px-6 py-12">Loading…</div>
  if (!profile) return null

  if (profile.role !== 'admin') {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16">
        <Card className="glass-card p-8 text-center">
          <Shield size={36} className="mx-auto text-rose-300 mb-3" />
          <h2 className="text-xl font-bold mb-2">Admin access required</h2>
          <p className="text-muted-foreground mb-5">You don't have permission to view this page.</p>
          <Button onClick={() => navigate('/')}>Go home</Button>
        </Card>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <PageHeader
        title="Admin dashboard"
        subtitle="Moderate the marketplace, manage sellers, and oversee platform safety."
        action={<Button variant="outline" onClick={loadOverview} className="gap-1"><RotateCcw size={14} /> Refresh</Button>}
      />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="bg-card/50 flex-wrap h-auto justify-start">
          <TabsTrigger value="overview" className="gap-1"><BarChart3 size={14} /> Overview</TabsTrigger>
          <TabsTrigger value="moderation" className="gap-1"><Package size={14} /> Moderation</TabsTrigger>
          <TabsTrigger value="refunds" className="gap-1"><AlertCircle size={14} /> Refunds</TabsTrigger>
          <TabsTrigger value="disputes" className="gap-1"><Scale size={14} /> Disputes</TabsTrigger>
          <TabsTrigger value="reports" className="gap-1"><Flag size={14} /> Reports</TabsTrigger>
          <TabsTrigger value="copyright" className="gap-1"><Lock size={14} /> Copyright</TabsTrigger>
          <TabsTrigger value="earnings" className="gap-1"><CreditCard size={14} /> Earnings</TabsTrigger>
          <TabsTrigger value="payouts" className="gap-1"><Users size={14} /> Payouts</TabsTrigger>
          <TabsTrigger value="affiliates" className="gap-1"><Users size={14} /> Affiliates</TabsTrigger>
          <TabsTrigger value="trust" className="gap-1"><Shield size={14} /> Trust & safety</TabsTrigger>
          <TabsTrigger value="sellers" className="gap-1"><Users size={14} /> Sellers</TabsTrigger>
          <TabsTrigger value="exports" className="gap-1"><FileDown size={14} /> Exports</TabsTrigger>
          <TabsTrigger value="safe-mode" className="gap-1"><Lock size={14} /> Safe mode</TabsTrigger>
          <TabsTrigger value="logs" className="gap-1"><MessageSquare size={14} /> Logs</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6">
          {!overview ? <p className="text-muted-foreground">Loading…</p> : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 mb-6">
                <Stat label="Products" value={overview.counts.products} icon={<Package size={16} />} />
                <Stat label="Approved" value={overview.counts.approved} icon={<CheckCircle2 size={16} />} accent="emerald" />
                <Stat label="Pending" value={overview.counts.pending} icon={<AlertCircle size={16} />} accent="amber" />
                <Stat label="Sellers" value={overview.counts.sellers} icon={<Users size={16} />} />
                <Stat label="Buyers" value={overview.counts.buyers} icon={<Users size={16} />} />
                <Stat label="Purchases" value={overview.counts.purchases} icon={<CreditCard size={16} />} />
                <Stat label="Refund requests" value={overview.counts.refundRequests} icon={<AlertCircle size={16} />} accent="amber" />
                <Stat label="Disputes" value={overview.counts.disputes} icon={<Scale size={16} />} accent="rose" />
                <Stat label="Copyright claims" value={overview.counts.copyrightClaims} icon={<Lock size={16} />} accent="rose" />
                <Stat label="Reports" value={overview.counts.reports} icon={<Flag size={16} />} accent="amber" />
                <Stat label="Affiliate links" value={overview.counts.affiliateLinks} icon={<Users size={16} />} />
                <Stat label="Refunded" value={overview.counts.refunded} icon={<XCircle size={16} />} accent="rose" />
              </div>
              <Card className="glass-card p-6">
                <h3 className="font-semibold mb-3">Platform revenue</h3>
                <div className="grid sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground text-xs">Gross volume</p>
                    <p className="text-2xl font-bold">{formatMoney(overview.revenue.grossVolume)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">Platform revenue (fees)</p>
                    <p className="text-2xl font-bold text-emerald-300">{formatMoney(overview.revenue.platformRevenue)}</p>
                  </div>
                </div>
              </Card>
            </>
          )}
        </TabsContent>

        <TabsContent value="moderation" className="mt-6">
          <ModerationPanel />
        </TabsContent>

        <TabsContent value="refunds" className="mt-6">
          <RefundsPanel />
        </TabsContent>

        <TabsContent value="disputes" className="mt-6">
          <DisputesPanel />
        </TabsContent>

        <TabsContent value="reports" className="mt-6">
          <ReportsPanel />
        </TabsContent>

        <TabsContent value="copyright" className="mt-6">
          <CopyrightPanel />
        </TabsContent>

        <TabsContent value="earnings" className="mt-6">
          <EarningsPanel />
        </TabsContent>

        <TabsContent value="payouts" className="mt-6">
          <PayoutsPanel />
        </TabsContent>

        <TabsContent value="affiliates" className="mt-6">
          <AffiliatesPanel />
        </TabsContent>

        <TabsContent value="trust" className="mt-6">
          <TrustSafetyPanel />
        </TabsContent>

        <TabsContent value="sellers" className="mt-6">
          <SellersPanel />
        </TabsContent>

        <TabsContent value="exports" className="mt-6">
          <ExportsPanel />
        </TabsContent>

        <TabsContent value="safe-mode" className="mt-6">
          <SafeModePanel />
        </TabsContent>

        <TabsContent value="logs" className="mt-6">
          <LogsPanel />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function Stat({ label, value, icon, accent }: { label: string; value: number; icon: React.ReactNode; accent?: 'emerald' | 'amber' | 'rose' }) {
  const map = {
    emerald: 'text-emerald-300 bg-emerald-500/10',
    amber: 'text-amber-300 bg-amber-500/10',
    rose: 'text-rose-300 bg-rose-500/10',
  }
  return (
    <Card className="glass-card p-4">
      <div className={`self-start inline-flex p-1.5 rounded-md mb-2 ${accent ? map[accent] : 'bg-foreground/5 text-muted-foreground'}`}>{icon}</div>
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </Card>
  )
}

function ModerationPanel() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const { toast } = useToast()

  const load = async () => {
    setLoading(true)
    try {
      const d = await apiGet<{ products: Product[] }>(`/api/admin/moderation?status=${filter}`)
      setProducts(d.products)
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { load() }, [filter])

  const act = async (id: string, action: string) => {
    try {
      await apiPost(`/api/admin/moderation/${id}`, { action })
      toast({ title: `Action: ${action}` })
      load()
    } catch (e) {
      toast({ title: 'Failed', description: e instanceof Error ? e.message : '', variant: 'destructive' })
    }
  }

  return (
    <Card className="glass-card p-4">
      <div className="flex gap-2 mb-4 overflow-x-auto">
        {['all', 'pending', 'approved', 'rejected', 'suspended', 'draft'].map((s) => (
          <Button key={s} size="sm" variant={filter === s ? 'default' : 'outline'} onClick={() => setFilter(s)}>
            {s}
          </Button>
        ))}
      </div>
      {loading ? <p className="text-muted-foreground">Loading…</p> : products.length === 0 ? (
        <EmptyState title="No products" icon="✅" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground border-b border-border">
              <tr>
                <th className="text-left p-2">Title</th>
                <th className="text-left p-2">Seller</th>
                <th className="text-center p-2">Status</th>
                <th className="text-right p-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className="border-b border-border/50">
                  <td className="p-2">{p.title}</td>
                  <td className="p-2">{p.seller?.storeName || '—'}</td>
                  <td className="p-2 text-center"><Badge variant="outline">{p.status}</Badge></td>
                  <td className="p-2 text-right">
                    <div className="flex gap-1 justify-end flex-wrap">
                      <Button size="sm" variant="ghost" className="text-emerald-300" onClick={() => act(p.id, 'approve')}>Approve</Button>
                      <Button size="sm" variant="ghost" className="text-rose-300" onClick={() => act(p.id, 'reject')}>Reject</Button>
                      <Button size="sm" variant="ghost" onClick={() => act(p.id, 'suspend')}>Suspend</Button>
                      {p.isFeatured ? (
                        <Button size="sm" variant="ghost" onClick={() => act(p.id, 'unfeature')}>Unfeature</Button>
                      ) : (
                        <Button size="sm" variant="ghost" onClick={() => act(p.id, 'feature')}>Feature</Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}

function RefundsPanel() {
  const [items, setItems] = useState<Array<{ id: string; reason: string; details: string | null; status: string; amount: number | null; purchase?: { product?: { title: string }; buyer?: { email: string }; seller?: { storeName: string } } }>>([])
  const { toast } = useToast()
  const load = async () => {
    try {
      const d = await apiGet<{ refunds: Array<{ id: string; reason: string; details: string | null; status: string; amount: number | null; purchase?: { product?: { title: string }; buyer?: { email: string }; seller?: { storeName: string } } }> }>('/api/admin/refunds')
      setItems(d.refunds)
    } catch { /* ignore */ }
  }
  useEffect(() => { load() }, [])
  const act = async (id: string, action: string) => {
    try {
      await apiPost(`/api/admin/refunds/${id}`, { action })
      toast({ title: `Refund ${action}` })
      load()
    } catch (e) {
      toast({ title: 'Failed', variant: 'destructive' })
    }
  }
  if (items.length === 0) return <EmptyState title="No refund requests" icon="✅" />
  return (
    <div className="space-y-2">
      {items.map((r) => (
        <Card key={r.id} className="glass-card p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-medium">{r.purchase?.product?.title || 'Product'}</p>
              <p className="text-xs text-muted-foreground">by {r.purchase?.seller?.storeName} • buyer: {r.purchase?.buyer?.email}</p>
              <p className="text-sm mt-2">Reason: {r.reason}{r.details ? ` — ${r.details}` : ''}</p>
              <p className="text-xs text-muted-foreground mt-1">Amount: {formatMoney(r.amount || 0)}</p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <Badge variant="outline">{r.status}</Badge>
              {r.status === 'open' && (
                <div className="flex gap-1">
                  <Button size="sm" variant="ghost" className="text-rose-300" onClick={() => act(r.id, 'process')}>Process refund</Button>
                  <Button size="sm" variant="ghost" onClick={() => act(r.id, 'reject')}>Reject</Button>
                </div>
              )}
            </div>
          </div>
        </Card>
      ))}
    </div>
  )
}

function DisputesPanel() {
  const [items, setItems] = useState<Array<{ id: string; reason: string | null; status: string; amount: number | null; createdAt: string; purchase?: { product?: { title: string } } }>>([])
  useEffect(() => {
    apiGet<{ disputes: Array<{ id: string; reason: string | null; status: string; amount: number | null; createdAt: string; purchase?: { product?: { title: string } } }> }>('/api/admin/disputes')
      .then((d) => setItems(d.disputes))
      .catch(() => {})
  }, [])
  if (items.length === 0) return <EmptyState title="No disputes" icon="✅" />
  return (
    <div className="space-y-2">
      {items.map((d) => (
        <Card key={d.id} className="glass-card p-4 flex justify-between items-center">
          <div>
            <p className="font-medium">{d.purchase?.product?.title || 'Purchase'}</p>
            <p className="text-xs text-muted-foreground">{d.reason} • {new Date(d.createdAt).toLocaleString()}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium">{formatMoney(d.amount || 0)}</span>
            <Badge variant="outline">{d.status}</Badge>
          </div>
        </Card>
      ))}
    </div>
  )
}

function ReportsPanel() {
  const [items, setItems] = useState<Array<{ id: string; reason: string; details: string | null; status: string; reporter?: { email: string }; product?: { title: string; slug: string } }>>([])
  const { toast } = useToast()
  const load = async () => {
    try {
      const d = await apiGet<{ reports: Array<{ id: string; reason: string; details: string | null; status: string; reporter?: { email: string }; product?: { title: string; slug: string } }> }>('/api/admin/reports')
      setItems(d.reports)
    } catch { /* ignore */ }
  }
  useEffect(() => { load() }, [])
  if (items.length === 0) return <EmptyState title="No reports" icon="✅" />
  return (
    <div className="space-y-2">
      {items.map((r) => (
        <Card key={r.id} className="glass-card p-4">
          <div className="flex justify-between items-start">
            <div>
              <p className="font-medium">{r.product?.title || 'Product'}</p>
              <p className="text-xs text-muted-foreground">Reported by {r.reporter?.email}</p>
              <p className="text-sm mt-1">{r.reason}{r.details ? ` — ${r.details}` : ''}</p>
            </div>
            <Badge variant="outline">{r.status}</Badge>
          </div>
        </Card>
      ))}
    </div>
  )
}

function CopyrightPanel() {
  const [items, setItems] = useState<Array<{ id: string; claimType: string; proofUrl: string | null; details: string | null; status: string; resolutionNote: string | null; product?: { title: string; slug: string } }>>([])
  const { toast } = useToast()
  const load = async () => {
    try {
      const d = await apiGet<{ claims: Array<{ id: string; claimType: string; proofUrl: string | null; details: string | null; status: string; resolutionNote: string | null; product?: { title: string; slug: string } }> }>('/api/admin/copyright')
      setItems(d.claims)
    } catch { /* ignore */ }
  }
  useEffect(() => { load() }, [])
  const act = async (id: string, action: string) => {
    try {
      await apiPost(`/api/admin/copyright/${id}`, { action })
      toast({ title: `Claim ${action}` })
      load()
    } catch { toast({ title: 'Failed', variant: 'destructive' }) }
  }
  if (items.length === 0) return <EmptyState title="No copyright claims" icon="✅" />
  return (
    <div className="space-y-2">
      {items.map((c) => (
        <Card key={c.id} className="glass-card p-4">
          <div className="flex justify-between gap-3">
            <div>
              <p className="font-medium">{c.product?.title}</p>
              <p className="text-xs text-muted-foreground">Type: {c.claimType}</p>
              <p className="text-sm mt-1">{c.details}</p>
              {c.proofUrl && <a href={c.proofUrl} target="_blank" rel="noreferrer" className="text-xs text-cyan-300 hover:underline">View proof →</a>}
              {c.resolutionNote && <p className="text-xs text-muted-foreground mt-1">Resolution: {c.resolutionNote}</p>}
            </div>
            <div className="flex flex-col items-end gap-2">
              <Badge variant="outline">{c.status}</Badge>
              {c.status === 'open' && (
                <div className="flex gap-1">
                  <Button size="sm" variant="ghost" className="text-emerald-300" onClick={() => act(c.id, 'accept')}>Accept</Button>
                  <Button size="sm" variant="ghost" className="text-rose-300" onClick={() => act(c.id, 'suspend_product')}>Takedown</Button>
                  <Button size="sm" variant="ghost" onClick={() => act(c.id, 'reject')}>Reject</Button>
                </div>
              )}
            </div>
          </div>
        </Card>
      ))}
    </div>
  )
}

function EarningsPanel() {
  const [bySeller, setBySeller] = useState<Array<{ sellerId: string; storeName: string; storeSlug: string; gross: number; fee: number; net: number; available: number; reversed: number }>>([])
  useEffect(() => {
    apiGet<{ bySeller: Array<{ sellerId: string; storeName: string; storeSlug: string; gross: number; fee: number; net: number; available: number; reversed: number }> }>('/api/admin/earnings')
      .then((d) => setBySeller(d.bySeller))
      .catch(() => {})
  }, [])
  if (bySeller.length === 0) return <EmptyState title="No seller earnings yet" />
  return (
    <Card className="glass-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs text-muted-foreground border-b border-border">
            <tr>
              <th className="text-left p-3">Store</th>
              <th className="text-right p-3">Gross</th>
              <th className="text-right p-3">Fees</th>
              <th className="text-right p-3">Net</th>
              <th className="text-right p-3">Available</th>
              <th className="text-right p-3">Reversed</th>
            </tr>
          </thead>
          <tbody>
            {bySeller.map((s) => (
              <tr key={s.sellerId} className="border-b border-border/50">
                <td className="p-3">{s.storeName}</td>
                <td className="p-3 text-right">{formatMoney(s.gross)}</td>
                <td className="p-3 text-right text-rose-300">- {formatMoney(s.fee)}</td>
                <td className="p-3 text-right font-medium">{formatMoney(s.net)}</td>
                <td className="p-3 text-right text-emerald-300">{formatMoney(s.available)}</td>
                <td className="p-3 text-right text-rose-300">{formatMoney(s.reversed)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

function PayoutsPanel() {
  const [payouts, setPayouts] = useState<Array<{ id: string; amount: number; status: string; reference: string | null; createdAt: string; seller?: { storeName: string } }>>([])
  const { toast } = useToast()
  const load = async () => {
    try {
      const d = await apiGet<{ payouts: Array<{ id: string; amount: number; status: string; reference: string | null; createdAt: string; seller?: { storeName: string } }> }>('/api/admin/payouts')
      setPayouts(d.payouts)
    } catch { /* ignore */ }
  }
  useEffect(() => { load() }, [])
  return (
    <div className="space-y-2">
      {payouts.length === 0 ? <EmptyState title="No payouts yet" icon="💸" /> : payouts.map((p) => (
        <Card key={p.id} className="glass-card p-3 flex justify-between items-center">
          <div>
            <p className="text-sm font-medium">{p.seller?.storeName || '—'}</p>
            <p className="text-xs text-muted-foreground">{new Date(p.createdAt).toLocaleString()} • {p.reference || '—'}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-medium">{formatMoney(p.amount)}</span>
            <Badge variant="outline">{p.status}</Badge>
          </div>
        </Card>
      ))}
    </div>
  )
}

function AffiliatesPanel() {
  const [data, setData] = useState<{ links: Array<{ id: string; code: string; commissionPercent: number; status: string; product?: { title: string }; seller?: { storeName: string }; _count?: { clicks: number; conversions: number } }>; conversions: Array<{ id: string; amount: number; commission: number; status: string }>; totalLiability: number } | null>(null)
  const { toast } = useToast()
  const load = async () => {
    try {
      const d = await apiGet('/api/admin/affiliates')
      setData(d as typeof data)
    } catch { /* ignore */ }
  }
  useEffect(() => { load() }, [])
  if (!data) return <p className="text-muted-foreground">Loading…</p>
  return (
    <div className="space-y-4">
      <Card className="glass-card p-4">
        <p className="text-xs text-muted-foreground">Affiliate liability (pending commissions)</p>
        <p className="text-2xl font-bold">{formatMoney(data.totalLiability)}</p>
      </Card>
      {data.links.length === 0 ? <EmptyState title="No affiliate links" /> : (
        <Card className="glass-card p-4">
          <div className="space-y-2">
            {data.links.map((l) => (
              <div key={l.id} className="flex justify-between items-center border-b border-border/50 pb-2 last:border-0">
                <div>
                  <p className="text-sm font-medium">{l.product?.title}</p>
                  <p className="text-xs text-muted-foreground">by {l.seller?.storeName} • code: {l.code} • {l.commissionPercent}%</p>
                </div>
                <Badge variant="outline">{l.status}</Badge>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}

function TrustSafetyPanel() {
  const [data, setData] = useState<{ sellerRisk: Array<{ seller: { id: string; storeName: string; storeSlug: string }; score: number; level: string; reasons: string[]; counts: { refunds: number; disputes: number; reports: number; sales: number } }>; safetyReviews: Array<{ id: string; type: string; severity: string; status: string; notes: string | null; product?: { title: string } }>; copyrightClaims: number; riskSignals: Array<{ id: string; signalType: string; severity: string; status: string; notes: string | null }> } | null>(null)
  useEffect(() => {
    apiGet('/api/admin/trust-safety').then((d) => setData(d as typeof data)).catch(() => {})
  }, [])
  if (!data) return <p className="text-muted-foreground">Loading…</p>
  return (
    <div className="space-y-4">
      <Card className="glass-card p-4">
        <h4 className="font-semibold mb-3">Seller risk overview</h4>
        {data.sellerRisk.length === 0 ? <p className="text-sm text-muted-foreground">No sellers yet.</p> : (
          <div className="space-y-2">
            {data.sellerRisk.map((s) => (
              <div key={s.seller.id} className="border border-border rounded p-2">
                <div className="flex justify-between">
                  <span className="text-sm font-medium">{s.seller.storeName}</span>
                  <Badge variant="outline" className={s.level === 'high' ? 'text-rose-300' : s.level === 'medium' ? 'text-amber-300' : 'text-emerald-300'}>
                    {s.level} ({s.score})
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">{s.reasons.join(', ') || 'No risk signals'}</p>
              </div>
            ))}
          </div>
        )}
      </Card>
      <Card className="glass-card p-4">
        <h4 className="font-semibold mb-3">Safety reviews ({data.safetyReviews.length})</h4>
        {data.safetyReviews.length === 0 ? <p className="text-sm text-muted-foreground">None.</p> : (
          <div className="space-y-2">
            {data.safetyReviews.map((r) => (
              <div key={r.id} className="border border-border rounded p-2 text-sm">
                <div className="flex justify-between">
                  <span>{r.product?.title}</span>
                  <Badge variant="outline">{r.severity}</Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-1">{r.type} — {r.notes}</p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}

function SellersPanel() {
  const [data, setData] = useState<{ sellers: Array<{ id: string; storeName: string; storeSlug: string; verificationStatus: string; userId: string }> } | null>(null)
  const { toast } = useToast()
  const load = async () => {
    try {
      const d = await apiGet('/api/admin/seller-verifications')
      setData(d as typeof data)
    } catch { /* ignore */ }
  }
  useEffect(() => { load() }, [])
  if (!data) return <p className="text-muted-foreground">Loading…</p>
  const act = async (id: string, action: string) => {
    try {
      await apiPost(`/api/admin/seller-verifications/${id}`, { action })
      toast({ title: `Seller ${action}` })
      load()
    } catch { toast({ title: 'Failed', variant: 'destructive' }) }
  }
  return (
    <Card className="glass-card p-4">
      {data.sellers.length === 0 ? <EmptyState title="No sellers yet" /> : (
        <div className="space-y-2">
          {data.sellers.map((s) => (
            <div key={s.id} className="border border-border rounded p-3 flex justify-between items-center">
              <div>
                <p className="font-medium">{s.storeName}</p>
                <p className="text-xs text-muted-foreground">/store/{s.storeSlug} • {s.verificationStatus}</p>
              </div>
              <div className="flex gap-1">
                {s.verificationStatus !== 'verified' && (
                  <Button size="sm" variant="ghost" className="text-emerald-300" onClick={() => act(s.id, 'verify_seller')}>Verify</Button>
                )}
                <Button size="sm" variant="ghost" className="text-rose-300" onClick={() => act(s.id, 'suspend_seller')}>Suspend</Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

function ExportsPanel() {
  const types = [
    { id: 'purchases', label: 'All purchases' },
    { id: 'refunds', label: 'Refund requests' },
    { id: 'disputes', label: 'Disputes' },
    { id: 'seller_earnings', label: 'Seller earnings' },
    { id: 'payouts', label: 'Payout logs' },
    { id: 'platform_revenue', label: 'Platform revenue' },
  ]
  return (
    <Card className="glass-card p-4">
      <h4 className="font-semibold mb-3">Export CSV reports</h4>
      <div className="grid sm:grid-cols-2 gap-2">
        {types.map((t) => (
          <Button
            key={t.id}
            variant="outline"
            className="justify-start gap-2"
            onClick={() => { window.open(`/api/admin/exports?type=${t.id}`, '_blank') }}
          >
            <FileDown size={14} /> {t.label}
          </Button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground mt-3">No secrets, card data, or private file paths are included in exports.</p>
    </Card>
  )
}

function SafeModePanel() {
  const [status, setStatus] = useState<{ marketplaceEnabled: boolean; checkoutEnabled: boolean; sellerUploadsEnabled: boolean; downloadsEnabled: boolean; maintenanceMessage: string } | null>(null)
  const { toast } = useToast()
  const load = async () => {
    try {
      const d = await apiGet<{ status: typeof status }>('/api/admin/safe-mode')
      setStatus(d.status)
    } catch { /* ignore */ }
  }
  useEffect(() => { load() }, [])
  if (!status) return <p className="text-muted-foreground">Loading…</p>
  const toggle = async (key: 'marketplaceEnabled' | 'checkoutEnabled' | 'sellerUploadsEnabled' | 'downloadsEnabled', value: boolean) => {
    try {
      await apiPost('/api/admin/safe-mode', { [key]: value })
      await load()
      toast({ title: `${key} ${value ? 'enabled' : 'disabled'}` })
    } catch { toast({ title: 'Failed', variant: 'destructive' }) }
  }
  return (
    <Card className="glass-card p-6 space-y-4">
      <h4 className="font-semibold">Platform safe mode</h4>
      <div className="space-y-3">
        <ToggleRow label="Marketplace visible" desc="Show product listings to buyers" value={status.marketplaceEnabled} onChange={(v) => toggle('marketplaceEnabled', v)} />
        <ToggleRow label="Checkout enabled" desc="Allow new purchases" value={status.checkoutEnabled} onChange={(v) => toggle('checkoutEnabled', v)} />
        <ToggleRow label="Seller uploads" desc="Allow sellers to submit new products" value={status.sellerUploadsEnabled} onChange={(v) => toggle('sellerUploadsEnabled', v)} />
        <ToggleRow label="Downloads enabled" desc="Allow file downloads for paid purchases" value={status.downloadsEnabled} onChange={(v) => toggle('downloadsEnabled', v)} />
      </div>
      <div>
        <Label>Maintenance message</Label>
        <Textarea
          value={status.maintenanceMessage}
          onChange={async (e) => {
            setStatus({ ...status, maintenanceMessage: e.target.value })
          }}
          rows={2}
          className="glass mt-1"
          placeholder="Shown to buyers when features are disabled"
        />
        <Button
          size="sm"
          className="mt-2"
          onClick={async () => {
            await apiPost('/api/admin/safe-mode', { maintenanceMessage: status.maintenanceMessage })
            toast({ title: 'Saved' })
          }}
        >Save message</Button>
      </div>
    </Card>
  )
}

function ToggleRow({ label, desc, value, onChange }: { label: string; desc: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between border border-border rounded-lg p-3">
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-muted-foreground">{desc}</p>
      </div>
      <Switch checked={value} onCheckedChange={onChange} />
    </div>
  )
}

function LogsPanel() {
  const [logs, setLogs] = useState<Array<{ id: string; action: string; targetType: string; targetId: string | null; reason: string | null; createdAt: string }>>([])
  useEffect(() => {
    apiGet<{ logs: Array<{ id: string; action: string; targetType: string; targetId: string | null; reason: string | null; createdAt: string }> }>('/api/admin/logs')
      .then((d) => setLogs(d.logs))
      .catch(() => {})
  }, [])
  if (logs.length === 0) return <EmptyState title="No audit logs yet" />
  return (
    <Card className="glass-card p-4">
      <div className="space-y-1 text-xs font-mono">
        {logs.map((l) => (
          <div key={l.id} className="border-b border-border/50 pb-1 last:border-0">
            <span className="text-muted-foreground">{new Date(l.createdAt).toLocaleString()}</span>
            {' '}
            <span className="text-violet-300">{l.action}</span>
            {' '}
            <span className="text-cyan-300">{l.targetType}</span>
            {l.targetId && <span className="text-muted-foreground"> → {l.targetId.slice(0, 8)}</span>}
            {l.reason && <span className="text-muted-foreground"> — {l.reason}</span>}
          </div>
        ))}
      </div>
    </Card>
  )
}
