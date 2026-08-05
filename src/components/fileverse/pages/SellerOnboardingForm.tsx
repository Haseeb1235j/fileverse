'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/components/providers/AuthProvider'
import { apiPost } from '@/lib/apiClient'
import { FileVerseMark } from '@/components/fileverse/FileVerseLogo'
import {
  Store as StoreIcon, User, Mail, MapPin, FileText, ArrowRight, ArrowLeft, Check, AlertCircle,
} from 'lucide-react'
import type { SellerProfile } from '@/lib/types'

interface Props {
  navigate: (to: string) => void
  onCreated: () => void
  defaultEmail?: string
}

const COUNTRIES = ['India', 'United States', 'United Kingdom', 'Australia', 'Canada', 'Germany', 'France', 'Singapore', 'United Arab Emirates', 'Other']

export function SellerOnboardingForm({ navigate, onCreated, defaultEmail }: Props) {
  const { refresh } = useAuth()
  const { toast } = useToast()
  const [storeName, setStoreName] = useState('')
  const [storeSlug, setStoreSlug] = useState('')
  const [storeDescription, setStoreDescription] = useState('')
  const [contactEmail, setContactEmail] = useState(defaultEmail || '')
  const [country, setCountry] = useState('India')
  const [bio, setBio] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Auto-generate slug from store name (URL-safe, lowercase, no spaces)
  const handleStoreNameChange = (value: string) => {
    setStoreName(value)
    if (!storeSlug || storeSlug === slugify(storeName)) {
      setStoreSlug(slugify(value))
    }
  }

  const validate = (): string | null => {
    if (!storeName.trim()) return 'Store name is required'
    if (!storeSlug.trim()) return 'Store slug is required'
    if (!/^[a-z0-9-]+$/.test(storeSlug)) return 'Store slug must be lowercase, URL-safe (letters, numbers, hyphens only), no spaces'
    if (!storeDescription.trim()) return 'Store description is required'
    if (!contactEmail.trim()) return 'Contact email is required'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) return 'Please enter a valid contact email'
    return null
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const validationError = validate()
    if (validationError) {
      setError(validationError)
      toast({ title: 'Please complete required fields', description: validationError, variant: 'destructive' })
      return
    }
    setLoading(true)
    try {
      const res = await apiPost<{ seller: SellerProfile; message?: string }>('/api/sellers/me/become', {
        storeName: storeName.trim(),
        storeSlug: storeSlug.trim(),
        storeDescription: storeDescription.trim(),
        contactEmail: contactEmail.trim(),
        country,
        bio: bio.trim(),
      })
      await refresh()
      toast({ title: 'Seller store created', description: 'Welcome to your seller dashboard.' })
      onCreated()
      navigate('/seller')
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Could not create seller profile'
      setError(msg)
      if (msg.toLowerCase().includes('slug') || msg.toLowerCase().includes('taken')) {
        toast({ title: 'Store slug already taken', description: 'Please choose a different store URL.', variant: 'destructive' })
      } else if (msg.toLowerCase().includes('profile')) {
        toast({ title: 'Profile missing', description: 'Repair profile first.', variant: 'destructive' })
      } else {
        toast({ title: 'Could not create seller profile', description: msg, variant: 'destructive' })
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
      <button onClick={() => navigate('/')} className="flex items-center gap-2 mb-6">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-cyan-500 flex items-center justify-center">
          <FileVerseMark size={20} className="text-white" />
        </div>
        <span className="font-bold text-lg">File<span className="gradient-text">Verse</span></span>
      </button>

      <Card className="glass-card p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-500 to-cyan-500 flex items-center justify-center shadow-[0_0_20px_rgba(124,58,237,0.3)]">
            <StoreIcon size={24} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Become a seller</h1>
            <p className="text-sm text-muted-foreground">Set up your store and start selling digital products.</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-400/30 flex items-start gap-2">
            <AlertCircle size={16} className="text-rose-400 mt-0.5 flex-shrink-0" />
            <p className="text-sm text-rose-200">{error}</p>
          </div>
        )}

        <form onSubmit={submit} className="space-y-4">
          <div>
            <Label className="flex items-center gap-1.5"><StoreIcon size={12} /> Store Name <span className="text-rose-400">*</span></Label>
            <Input
              value={storeName}
              onChange={(e) => handleStoreNameChange(e.target.value)}
              className="glass mt-1"
              placeholder="e.g. Haseeb Digital Labs"
              required
            />
          </div>

          <div>
            <Label>Store URL <span className="text-rose-400">*</span></Label>
            <div className="relative mt-1">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground pointer-events-none">/store/</span>
              <Input
                value={storeSlug}
                onChange={(e) => setStoreSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                className="glass pl-16"
                placeholder="haseeb-digital-labs"
                required
              />
            </div>
            <p className="text-xs text-muted-foreground mt-1">Lowercase, letters/numbers/hyphens only. This is your public store URL.</p>
          </div>

          <div>
            <Label className="flex items-center gap-1.5"><FileText size={12} /> Store Description <span className="text-rose-400">*</span></Label>
            <Textarea
              value={storeDescription}
              onChange={(e) => setStoreDescription(e.target.value)}
              rows={3}
              className="glass mt-1"
              placeholder="What kind of digital products do you sell?"
              required
            />
          </div>

          <div>
            <Label className="flex items-center gap-1.5"><User size={12} /> Seller Bio</Label>
            <Textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={2}
              className="glass mt-1"
              placeholder="Tell buyers about yourself (optional)"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label className="flex items-center gap-1.5"><Mail size={12} /> Contact Email <span className="text-rose-400">*</span></Label>
              <Input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="glass mt-1"
                placeholder="you@example.com"
                required
              />
            </div>
            <div>
              <Label className="flex items-center gap-1.5"><MapPin size={12} /> Country</Label>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm h-10"
              >
                {COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>

          <div className="pt-3 flex flex-col sm:flex-row gap-2">
            <Button type="button" variant="ghost" onClick={() => navigate('/buyer')} className="gap-1">
              <ArrowLeft size={14} /> Back
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="gap-2 bg-gradient-to-r from-violet-600 to-cyan-600 hover:from-violet-500 hover:to-cyan-500 shadow-[0_0_20px_rgba(124,58,237,0.3)] flex-1"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Creating store…
                </>
              ) : (
                <>
                  <StoreIcon size={16} /> Create Seller Store
                  <ArrowRight size={16} />
                </>
              )}
            </Button>
          </div>
        </form>

        <div className="mt-6 pt-6 border-t border-border">
          <p className="text-xs text-muted-foreground">
            After creating your store, you'll be able to upload products, connect Stripe for payouts, and appear in the marketplace. Your seller status starts as <Badge variant="outline" className="text-amber-300 ml-1">pending</Badge> until verified.
          </p>
        </div>
      </Card>
    </div>
  )
}

function slugify(s: string): string {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}
