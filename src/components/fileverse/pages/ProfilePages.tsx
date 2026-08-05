'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/components/providers/AuthProvider'
import { PageHeader, EmptyState, ErrorState } from '@/components/fileverse/shared'
import { apiGet, apiPatch } from '@/lib/apiClient'
import {
  User as UserIcon, Mail, MapPin, Shield, CheckCircle2, XCircle, AlertTriangle,
  Database, HardDrive, Server, Lock, Wrench,
} from 'lucide-react'

export function ProfilePage({ navigate }: { navigate: (to: string) => void }) {
  const { profile, loading, refresh, signOut } = useAuth()
  const { toast } = useToast()
  const [fullName, setFullName] = useState('')
  const [username, setUsername] = useState('')
  const [bio, setBio] = useState('')
  const [country, setCountry] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName || '')
      setUsername(profile.username || '')
      setBio(profile.bio || '')
      setCountry(profile.country || '')
    }
  }, [profile])

  if (loading) return <div className="max-w-3xl mx-auto px-6 py-12">Loading…</div>
  if (!profile) {
    navigate('/signin')
    return null
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <PageHeader title="Profile settings" subtitle="Manage your account and public profile." />

      <Card className="glass-card p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-14 h-14 rounded-full bg-gradient-to-br from-violet-500 to-cyan-500 flex items-center justify-center text-xl font-bold">
            {(profile.fullName || profile.email)[0].toUpperCase()}
          </div>
          <div>
            <p className="font-semibold text-lg">{profile.fullName || profile.email}</p>
            <p className="text-sm text-muted-foreground">{profile.email}</p>
            <Badge variant="outline" className="mt-1 capitalize">{profile.role}</Badge>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <Label>Full name</Label>
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} className="glass mt-1" />
          </div>
          <div>
            <Label>Username</Label>
            <Input value={username} onChange={(e) => setUsername(e.target.value)} className="glass mt-1" />
          </div>
        </div>
        <div>
          <Label>Bio</Label>
          <Textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} className="glass mt-1" />
        </div>
        <div>
          <Label>Country</Label>
          <Input value={country} onChange={(e) => setCountry(e.target.value)} className="glass mt-1" placeholder="e.g. IN" />
        </div>

        <div className="flex gap-2 pt-2">
          <Button
            disabled={saving}
            onClick={async () => {
              setSaving(true)
              try {
                await apiPatch('/api/auth/me', { fullName, username, bio, country })
                await refresh()
                toast({ title: 'Profile updated' })
              } catch (e) {
                toast({ title: 'Failed', description: e instanceof Error ? e.message : '', variant: 'destructive' })
              } finally {
                setSaving(false)
              }
            }}
          >
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
          <Button variant="outline" onClick={async () => { await signOut(); navigate('/') }}>
            Sign out
          </Button>
        </div>
      </Card>

      <Card className="glass-card p-6 mt-4">
        <h4 className="font-semibold mb-2">Account</h4>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Email</span>
            <span>{profile.email}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Role</span>
            <Badge variant="outline" className="capitalize">{profile.role}</Badge>
          </div>
        </div>
      </Card>
    </div>
  )
}

interface SetupStatus {
  mode: string
  supabase: { configured: boolean; note: string }
  tables: Array<{ name: string; ok: boolean }>
  storageBuckets: Array<{ name: string; type: string; simulated: boolean }>
  edgeFunctions: Array<{ name: string; status: string }>
  categories: { count: number; expected: number }
  dataStats: { products: number; sellers: number }
  routes: Array<{ path: string; name: string }>
  legalPages: string[]
  noFrontendSecrets: boolean
  deploymentReadiness: Array<{ item: string; status: string }>
  platformStatus: { marketplaceEnabled: boolean; checkoutEnabled: boolean; sellerUploadsEnabled: boolean; downloadsEnabled: boolean; maintenanceMessage: string }
}

export function SetupStatusPage() {
  const [data, setData] = useState<SetupStatus | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    apiGet<SetupStatus>('/api/setup-status').then(setData).catch((e) => setError(e instanceof Error ? e.message : 'Failed'))
  }, [])

  if (error) return <div className="max-w-3xl mx-auto px-6 py-16"><ErrorState message={error} /></div>
  if (!data) return <div className="max-w-3xl mx-auto px-6 py-12">Loading…</div>

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <PageHeader title="Setup status" subtitle="Live diagnostics of FileVerse configuration, schema, and deployment readiness." />

      <div className="grid sm:grid-cols-3 gap-3 mb-6">
        <Card className="glass-card p-4">
          <Wrench className="text-violet-300 mb-2" size={18} />
          <div className="text-lg font-bold capitalize">{data.mode}</div>
          <div className="text-xs text-muted-foreground">Operating mode</div>
        </Card>
        <Card className="glass-card p-4">
          <Database className="text-cyan-300 mb-2" size={18} />
          <div className="text-lg font-bold">{data.dataStats.products} / {data.dataStats.sellers}</div>
          <div className="text-xs text-muted-foreground">Products / sellers</div>
        </Card>
        <Card className="glass-card p-4">
          <Shield className="text-emerald-300 mb-2" size={18} />
          <div className="text-lg font-bold">{data.noFrontendSecrets ? 'No' : '!!'}</div>
          <div className="text-xs text-muted-foreground">Frontend secrets detected</div>
        </Card>
      </div>

      <Card className="glass-card p-5 mb-4">
        <div className="flex items-start gap-3">
          <AlertTriangle size={18} className="text-amber-400 mt-0.5" />
          <div className="text-sm">
            <p className="font-medium text-amber-200">Demo / local mode active</p>
            <p className="text-muted-foreground mt-1">{data.supabase.note}</p>
          </div>
        </div>
      </Card>

      <Section title="Database tables" icon={<Database size={16} />}>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {data.tables.map((t) => (
            <div key={t.name} className="flex items-center gap-2 text-sm border border-border rounded p-2">
              {t.ok ? <CheckCircle2 size={14} className="text-emerald-400" /> : <XCircle size={14} className="text-rose-400" />}
              <code className="text-xs">{t.name}</code>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Storage buckets" icon={<HardDrive size={16} />}>
        <div className="grid sm:grid-cols-2 gap-2">
          {data.storageBuckets.map((b) => (
            <div key={b.name} className="flex items-center justify-between border border-border rounded p-2 text-sm">
              <code className="text-xs">{b.name}</code>
              <div className="flex gap-2">
                <Badge variant="outline" className="text-[10px]">{b.type}</Badge>
                {b.simulated && <Badge variant="outline" className="text-[10px] text-amber-300">simulated</Badge>}
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Edge Functions → Next.js API route mapping" icon={<Server size={16} />}>
        <div className="grid sm:grid-cols-2 gap-2">
          {data.edgeFunctions.map((f) => (
            <div key={f.name} className="border border-border rounded p-2 text-xs">
              <code className="text-cyan-300">{f.name}</code>
              <p className="text-muted-foreground mt-0.5">{f.status}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Routes" icon={<Server size={16} />}>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {data.routes.map((r) => (
            <div key={r.path} className="border border-border rounded p-2 text-xs">
              <p className="text-foreground">{r.name}</p>
              <code className="text-muted-foreground">{r.path}</code>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Legal pages" icon={<Lock size={16} />}>
        <div className="flex flex-wrap gap-2">
          {data.legalPages.map((p) => (
            <Badge key={p} variant="outline">{p}</Badge>
          ))}
        </div>
      </Section>

      <Section title="Deployment readiness" icon={<CheckCircle2 size={16} />}>
        <div className="space-y-1">
          {data.deploymentReadiness.map((r) => (
            <div key={r.item} className="flex items-center justify-between border border-border rounded p-2 text-sm">
              <span>{r.item}</span>
              <Badge variant="outline" className={r.status === 'ready' ? 'text-emerald-300' : r.status === 'pending' ? 'text-amber-300' : 'text-cyan-300'}>{r.status}</Badge>
            </div>
          ))}
        </div>
      </Section>
    </div>
  )
}

function Section({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card className="glass-card p-5 mb-4">
      <h3 className="font-semibold mb-3 flex items-center gap-2">{icon} {title}</h3>
      {children}
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Legal pages
// ---------------------------------------------------------------------------

const LEGAL_WARNING = 'Legal review required: This page is a placeholder and must be reviewed by a qualified legal professional before production launch.'

export function LegalPage({ kind, navigate }: { kind: 'terms' | 'privacy' | 'refund-policy' | 'content-policy'; navigate: (to: string) => void }) {
  const titles = {
    'terms': 'Terms of Service',
    'privacy': 'Privacy Policy',
    'refund-policy': 'Refund Policy',
    'content-policy': 'Content Policy',
  }
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <PageHeader title={titles[kind]} subtitle="Last updated: 2026" />
      <Card className="glass-card p-4 mb-4 border-amber-400/30 bg-amber-500/5">
        <div className="flex items-start gap-3">
          <AlertTriangle size={16} className="text-amber-400 mt-0.5" />
          <p className="text-xs text-amber-200">{LEGAL_WARNING}</p>
        </div>
      </Card>
      <Card className="glass-card p-6 prose prose-invert max-w-none">
        {kind === 'terms' && <TermsBody />}
        {kind === 'privacy' && <PrivacyBody />}
        {kind === 'refund-policy' && <RefundPolicyBody />}
        {kind === 'content-policy' && <ContentPolicyBody />}
      </Card>
      <div className="mt-6 text-center">
        <Button variant="outline" onClick={() => navigate('/')}>Back to home</Button>
      </div>
    </div>
  )
}

function TermsBody() {
  return (
    <div className="space-y-4 text-sm text-foreground/90 leading-relaxed">
      <h2 className="text-xl font-bold">1. Acceptance of Terms</h2>
      <p>By accessing or using FileVerse (&ldquo;the Platform&rdquo;), you agree to be bound by these Terms of Service. If you do not agree, you must not access or use the Platform. These terms form a legally binding agreement between you and FileVerse.</p>
      <h2 className="text-xl font-bold">2. Definitions</h2>
      <p>&ldquo;Seller&rdquo; refers to any user who lists digital products for sale. &ldquo;Buyer&rdquo; refers to any user who purchases digital products. &ldquo;Digital Products&rdquo; includes templates, ebooks, prompts, code kits, courses, and any other downloadable content offered on the Platform.</p>
      <h2 className="text-xl font-bold">3. Seller Obligations</h2>
      <p>Sellers must own or have proper licensing rights for all products they list. Sellers are responsible for accurate descriptions, working files, and honoring their stated refund policy. Sellers grant FileVerse a non-exclusive license to host and deliver their products to verified buyers.</p>
      <h2 className="text-xl font-bold">4. Buyer Obligations</h2>
      <p>Buyers agree to use purchased products only under the stated license terms. Personal-use licenses prohibit redistribution, resale, or commercial deployment. Commercial licenses extend rights as described on the product page.</p>
      <h2 className="text-xl font-bold">5. Payments & Platform Fees</h2>
      <p>Payments are processed by Stripe. FileVerse deducts a platform fee (default 15%) from each sale before remitting the balance to the seller. Sellers receive payouts via Stripe Connect according to their connected account settings.</p>
      <h2 className="text-xl font-bold">6. Prohibited Conduct</h2>
      <p>Users must not list pirated software, copyright-infringing content, malware, cracked applications, phishing kits, fake documents, government ID templates, stolen assets, illegal adult content, dangerous or regulated products, or any fraudulent materials. Violations result in immediate suspension and forfeiture of pending earnings.</p>
      <h2 className="text-xl font-bold">7. Termination</h2>
      <p>FileVerse may suspend or terminate accounts at any time for violations of these Terms. Upon termination, sellers forfeit pending payouts associated with policy violations.</p>
      <h2 className="text-xl font-bold">8. Disclaimers</h2>
      <p>FileVerse is provided &ldquo;as is&rdquo; without warranties of any kind. We do not guarantee that files are malware-free unless explicitly verified server-side. We do not perform legal copyright verification.</p>
      <h2 className="text-xl font-bold">9. Changes to Terms</h2>
      <p>We may update these Terms from time to time. Continued use of the Platform after changes constitutes acceptance of the revised Terms.</p>
    </div>
  )
}

function PrivacyBody() {
  return (
    <div className="space-y-4 text-sm text-foreground/90 leading-relaxed">
      <h2 className="text-xl font-bold">1. Information We Collect</h2>
      <p>We collect account information (name, email, country), payment metadata processed by Stripe (we never store card numbers), product listings, purchase records, and analytics events (page views, clicks, conversions).</p>
      <h2 className="text-xl font-bold">2. How We Use Information</h2>
      <p>We use your information to operate the marketplace, process payments, deliver purchased files, prevent fraud, comply with legal obligations, and improve the Platform. We do not sell your personal information to third parties.</p>
      <h2 className="text-xl font-bold">3. Data Storage</h2>
      <p>Account data is stored in our database. Paid product files are stored in private Supabase Storage buckets accessible only via time-limited signed URLs issued after purchase verification. Public previews and cover images are stored in public buckets.</p>
      <h2 className="text-xl font-bold">4. Cookies & Sessions</h2>
      <p>We use essential cookies for session authentication. We do not use advertising cookies. Analytics events are stored server-side and are not shared with third-party analytics providers.</p>
      <h2 className="text-xl font-bold">5. Data Retention</h2>
      <p>We retain account data for as long as your account is active. Purchase records and receipts are retained for 7 years for tax and legal compliance. Refund and dispute records are retained for 5 years.</p>
      <h2 className="text-xl font-bold">6. Your Rights</h2>
      <p>You may request export, correction, or deletion of your personal data by contacting our privacy team. Certain data (e.g., completed purchase records) may be retained for legal compliance even after account deletion.</p>
      <h2 className="text-xl font-bold">7. Security</h2>
      <p>We use row-level security, signed URLs, server-side payment verification, and admin role checks on sensitive actions. No security system is perfect — we recommend strong passwords and enabling 2FA where available.</p>
      <h2 className="text-xl font-bold">8. Children's Privacy</h2>
      <p>FileVerse is not intended for users under 16. We do not knowingly collect data from minors. If you believe we have collected data from a minor, please contact us immediately.</p>
    </div>
  )
}

function RefundPolicyBody() {
  return (
    <div className="space-y-4 text-sm text-foreground/90 leading-relaxed">
      <h2 className="text-xl font-bold">1. Refund Window</h2>
      <p>Buyers may request a refund within 14 days of purchase for most digital products. Refund eligibility depends on whether files have been downloaded and the seller's stated refund policy.</p>
      <h2 className="text-xl font-bold">2. How to Request a Refund</h2>
      <p>Submit a refund request from your buyer dashboard. Include a clear reason and any supporting details. Our team reviews requests within 3 business days.</p>
      <h2 className="text-xl font-bold">3. Eligibility Criteria</h2>
      <p>Refunds are typically granted when: the product is significantly not as described, files are corrupted or inaccessible, or the product was purchased by mistake and not downloaded. Refunds may be denied if files have been downloaded and the product matches its description.</p>
      <h2 className="text-xl font-bold">4. Processing</h2>
      <p>Approved refunds are processed via Stripe. The refund is returned to the original payment method within 5–10 business days. Seller earnings are reversed automatically. Affiliate commissions on refunded purchases are reversed.</p>
      <h2 className="text-xl font-bold">5. Disputes</h2>
      <p>If a buyer disputes a charge via their bank or Stripe, the purchase is marked as disputed. Sellers may be debited the disputed amount. Repeated disputes may result in seller suspension.</p>
      <h2 className="text-xl font-bold">6. Exclusions</h2>
      <p>Refunds are not available for products explicitly marked as &ldquo;non-refundable&rdquo; on the product page, or for products purchased more than 30 days ago.</p>
    </div>
  )
}

function ContentPolicyBody() {
  return (
    <div className="space-y-4 text-sm text-foreground/90 leading-relaxed">
      <h2 className="text-xl font-bold">1. Allowed Content</h2>
      <p>FileVerse welcomes original digital products including PDF guides, resume templates, AI prompt packs, code templates, SaaS starter kits, website and mobile app templates, Notion templates, business documents, study notes, digital art, audio packs, video assets, games, UI kits, productivity templates, trading journals, creator launch kits, and license-based digital downloads.</p>
      <h2 className="text-xl font-bold">2. Prohibited Content</h2>
      <p>The following content is strictly prohibited and will be removed immediately:</p>
      <ul className="list-disc pl-6 space-y-1">
        <li>Pirated software or cracked applications</li>
        <li>Copyright-infringing PDFs, ebooks, or courses</li>
        <li>Malware, trojans, keyloggers, or any malicious code</li>
        <li>Phishing kits or scam templates</li>
        <li>Fake government IDs, passports, or identity documents</li>
        <li>Stolen or leaked assets</li>
        <li>Illegal adult content</li>
        <li>Dangerous or regulated products (weapons, drugs, explosives)</li>
        <li>Fraud or scam products of any kind</li>
        <li>Counterfeit goods or trademark-infringing assets</li>
      </ul>
      <h2 className="text-xl font-bold">3. Review Process</h2>
      <p>All submitted products go through automated safety checks (suspicious keyword detection, duplicate title detection, listing quality scoring) and may be reviewed by our moderation team before approval. Approved products can be re-reviewed if reported.</p>
      <h2 className="text-xl font-bold">4. Reporting Violations</h2>
      <p>Use the &ldquo;Report copyright issue&rdquo; button on any product page to file a claim. Provide proof and a clear explanation. Our trust & safety team reviews every claim within 3 business days and can take down infringing content immediately.</p>
      <h2 className="text-xl font-bold">5. Enforcement</h2>
      <p>Violations result in product takedown, account suspension, and forfeiture of pending earnings. Serious violations may be reported to law enforcement. Sellers with repeated violations are permanently banned from the Platform.</p>
      <h2 className="text-xl font-bold">6. Limitations</h2>
      <p>FileVerse does not perform malware scanning unless explicitly verified server-side. We do not perform legal copyright verification. We rely on community reports and proactive moderation to enforce this policy.</p>
    </div>
  )
}
