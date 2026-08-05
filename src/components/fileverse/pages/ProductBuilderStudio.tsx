'use client'

import { useState, useMemo } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import { apiPost, apiPatch, parseTags } from '@/lib/apiClient'
import { uploadProductAsset } from '@/lib/uploadClient'
import { CATEGORIES, getCategoryName } from '@/lib/categories'
import { formatMoney } from '@/lib/finance'
import type { Product } from '@/lib/types'
import {
  Plus, Save, Send, X, Lock, FileText, Sparkles, CheckCircle2, AlertCircle,
  Image as ImageIcon, Link2, FileCode, Play, BookOpen, Eye, Star, Download, ShieldCheck,
  HelpCircle,
} from 'lucide-react'

const PRODUCT_TYPES = [
  { value: 'pdf_ebook', label: 'PDF / eBook' },
  { value: 'prompt_pack', label: 'Prompt Pack' },
  { value: 'code_project', label: 'Code Project' },
  { value: 'website_template', label: 'Website Template' },
  { value: 'app_template', label: 'App Template' },
  { value: 'ui_kit', label: 'UI Kit' },
  { value: 'spreadsheet', label: 'Spreadsheet' },
  { value: 'notion_template', label: 'Notion Template' },
  { value: 'audio_pack', label: 'Audio Pack' },
  { value: 'video_asset', label: 'Video Asset' },
  { value: 'game', label: 'Game' },
  { value: 'other', label: 'Other Digital Product' },
]

const PREVIEW_TYPES = [
  { value: 'none', label: 'No Demo', icon: X },
  { value: 'images', label: 'Preview Images', icon: ImageIcon },
  { value: 'sample_text', label: 'Sample Text', icon: FileText },
  { value: 'sample_pdf', label: 'Sample PDF Pages', icon: FileText },
  { value: 'media', label: 'Sample Video/Audio', icon: Play },
  { value: 'live_demo_url', label: 'Live Demo URL', icon: Link2 },
  { value: 'readme', label: 'README / Documentation', icon: BookOpen },
]

const DEMO_SUGGESTIONS: Record<string, string> = {
  pdf_ebook: 'Best demo: upload first 2–3 pages as preview PDF or paste sample text.',
  prompt_pack: 'Best demo: show 3 sample prompts and 1 example output.',
  code_project: 'Best demo: add screenshots, README preview, and live demo URL if deployed.',
  website_template: 'Best demo: upload 3 preview images showing the final design.',
  app_template: 'Best demo: add live demo URL, screenshots, and short instructions.',
  ui_kit: 'Best demo: upload 3 preview images showing components in use.',
  spreadsheet: 'Best demo: upload a screenshot or paste sample formulas.',
  notion_template: 'Best demo: upload 2-3 screenshots of the template pages.',
  audio_pack: 'Best demo: upload a 10–30 second audio sample.',
  video_asset: 'Best demo: upload a short watermarked preview clip.',
  game: 'Best demo: add live demo URL, screenshots, and short instructions.',
  other: 'Best demo: add screenshots or a short description of what buyers get.',
}

const COVER_GRADIENTS = [
  'linear-gradient(135deg,#7c3aed 0%,#4f46e5 100%)',
  'linear-gradient(135deg,#0891b2 0%,#0e7490 100%)',
  'linear-gradient(135deg,#db2777 0%,#9333ea 100%)',
  'linear-gradient(135deg,#16a34a 0%,#0891b2 100%)',
  'linear-gradient(135deg,#f59e0b 0%,#dc2626 100%)',
  'linear-gradient(135deg,#0ea5e9 0%,#22d3ee 100%)',
  'linear-gradient(135deg,#9333ea 0%,#6d28d9 100%)',
]

interface Props {
  onClose: () => void
  onSaved: () => void
  editingProduct?: Product | null
  storeName?: string
}

function slugify(s: string): string {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}

export function ProductBuilderStudio({ onClose, onSaved, editingProduct, storeName }: Props) {
  const { toast } = useToast()
  const [saving, setSaving] = useState(false)
  const [activeTab, setActiveTab] = useState('details')
  const [showPreviewMobile, setShowPreviewMobile] = useState(false)

  // Form state — initialized from editingProduct if provided
  const [title, setTitle] = useState(editingProduct?.title || '')
  const [slug, setSlug] = useState(editingProduct?.slug || '')
  const [slugEdited, setSlugEdited] = useState(!!editingProduct)
  const [shortDescription, setShortDescription] = useState(editingProduct?.shortDescription || '')
  const [description, setDescription] = useState(editingProduct?.description || '')
  const [category, setCategory] = useState(editingProduct?.category || 'other')
  const [productType, setProductType] = useState(editingProduct?.productType || 'other')
  const [price, setPrice] = useState(editingProduct?.price || 199)
  const [isFree, setIsFree] = useState(editingProduct?.isFree || false)
  const [tags, setTags] = useState(editingProduct ? parseTags(editingProduct.tags).join(', ') : '')
  const [coverGradient, setCoverGradient] = useState(editingProduct?.coverGradient || COVER_GRADIENTS[0])
  const [coverImageUrl, setCoverImageUrl] = useState(editingProduct?.coverImageUrl || '')
  const [coverMode, setCoverMode] = useState<'gradient' | 'upload'>(editingProduct?.coverImageUrl ? 'upload' : 'gradient')
  const [uploadingCover, setUploadingCover] = useState(false)
  const [licenseType, setLicenseType] = useState(editingProduct?.licenseType || 'personal')
  const [commercialUse, setCommercialUse] = useState(editingProduct?.commercialUseAllowed || false)
  const [refundPolicy, setRefundPolicy] = useState(editingProduct?.refundPolicy || '')

  // Demo/preview fields
  const [previewType, setPreviewType] = useState(editingProduct?.previewType || 'none')
  const [previewText, setPreviewText] = useState(editingProduct?.previewText || '')
  const [previewUrl, setPreviewUrl] = useState(editingProduct?.previewUrl || '')
  const [readmePreview, setReadmePreview] = useState(editingProduct?.readmePreview || '')
  const [previewImages, setPreviewImages] = useState<string[]>(() => {
    if (!editingProduct?.previewImages) return []
    try { return JSON.parse(editingProduct.previewImages) as string[] } catch { return [] }
  })
  const [imageUrlInput, setImageUrlInput] = useState('')

  // Paid file fields (demo mode — simulated)
  const [paidFileName, setPaidFileName] = useState(editingProduct?.paidFileName || '')
  const [paidFileSize, setPaidFileSize] = useState(editingProduct?.paidFileSize || 0)
  const [paidFilePath, setPaidFilePath] = useState(editingProduct?.paidFilePath || '')
  const [paidFileType, setPaidFileType] = useState(editingProduct?.paidFileType || '')
  const [uploadingPaidFile, setUploadingPaidFile] = useState(false)
  const [uploadingPreview, setUploadingPreview] = useState(false)

  // Auto-generate slug from title
  const handleTitleChange = (v: string) => {
    setTitle(v)
    if (!slugEdited) setSlug(slugify(v))
  }

  // Compute listing quality score in real-time
  const qualityScore = useMemo(() => {
    let s = 0
    if (title.length >= 8) s += 15
    if (shortDescription.length >= 30) s += 12
    if (description.length >= 120) s += 18
    if (category) s += 10
    if (coverGradient || coverImageUrl) s += 12
    if (tags.split(',').filter(Boolean).length >= 3) s += 10
    if (previewType !== 'none') s += 10
    if (licenseType !== 'personal') s += 5
    if (paidFileName) s += 8
    return Math.min(100, s)
  }, [title, shortDescription, description, category, coverGradient, coverImageUrl, tags, previewType, licenseType, paidFileName])

  // Validation for submit
  const validationErrors = useMemo(() => {
    const errs: string[] = []
    if (!title.trim()) errs.push('Product name is required')
    if (title.length < 6) errs.push('Product name must be at least 6 characters')
    if (!shortDescription.trim()) errs.push('Short description is required')
    if (!description.trim()) errs.push('Full description is required')
    if (!category) errs.push('Category is required')
    if (!isFree && (!price || price <= 0)) errs.push('Price must be set (or mark as free)')
    if (!slug.trim()) errs.push('URL slug is required')
    return errs
  }, [title, shortDescription, description, category, isFree, price, slug])

  // Per-step validity — a step only shows a green tick when its fields are
  // actually valid, not merely because the user visited the tab.
  const detailsValid = validationErrors.length === 0
  const demoValid = previewType !== 'none' && (
    (previewType === 'images' && previewImages.length > 0) ||
    (previewType === 'sample_text' && previewText.trim().length > 0) ||
    (previewType === 'sample_pdf' && !!previewUrl) ||
    (previewType === 'media' && !!previewUrl.trim()) ||
    (previewType === 'live_demo_url' && !!previewUrl.trim()) ||
    (previewType === 'readme' && readmePreview.trim().length > 0)
  )
  const filesValid = !!paidFileName

  const buildPayload = (status: 'draft' | 'pending') => {
    const tagsArr = tags.split(',').map((t) => t.trim()).filter(Boolean)
    return {
      id: editingProduct?.id,
      title: title.trim(),
      slug: slug.trim() || slugify(title),
      shortDescription: shortDescription.trim(),
      description: description.trim(),
      category,
      productType,
      price: isFree ? 0 : price,
      isFree,
      tags: tagsArr,
      // Cover: if upload mode and image exists, use image URL. Otherwise use gradient.
      coverImageUrl: coverMode === 'upload' && coverImageUrl ? coverImageUrl : coverGradient,
      coverGradient,
      licenseType,
      commercialUseAllowed: commercialUse,
      refundPolicy: refundPolicy.trim() || undefined,
      previewType,
      previewText: previewType === 'sample_text' ? previewText : undefined,
      previewUrl: (previewType === 'live_demo_url' || previewType === 'media') ? previewUrl : undefined,
      previewImages: previewType === 'images' ? previewImages : [],
      readmePreview: previewType === 'readme' ? readmePreview : undefined,
      demoAvailable: previewType !== 'none',
      paidFileName: paidFileName || undefined,
      paidFilePath: paidFilePath || (paidFileName ? `/product-files/${slug || slugify(title)}.zip` : undefined),
      paidFileSize: paidFileSize || undefined,
      paidFileType: paidFileType || (paidFileName ? 'application/zip' : undefined),
      status,
    }
  }

  const handleSave = async (status: 'draft' | 'pending') => {
    if (status === 'pending' && validationErrors.length > 0) {
      setActiveTab('details')
      toast({ title: 'Complete these before submitting', description: validationErrors[0], variant: 'destructive' })
      return
    }
    setSaving(true)
    try {
      const payload = buildPayload(status)
      if (editingProduct?.id) {
        await apiPatch('/api/products', payload)
      } else {
        await apiPost('/api/products', payload)
      }
      toast({
        title: status === 'draft' ? 'Draft saved' : 'Submitted for review!',
        description: status === 'draft'
          ? 'Your product is saved privately. Submit it for review when ready.'
          : 'Our team will review your product. Once approved, it goes live in the marketplace.',
      })
      onSaved()
    } catch (e) {
      toast({ title: 'Failed to save', description: e instanceof Error ? e.message : '', variant: 'destructive' })
    } finally {
      setSaving(false)
    }
  }

  const addImageUrl = () => {
    if (imageUrlInput.trim()) {
      setPreviewImages([...previewImages, imageUrlInput.trim()])
      setImageUrlInput('')
    }
  }

  const isEditingApproved = editingProduct?.status === 'approved'

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="p-0 gap-0 overflow-hidden bg-background border border-border shadow-2xl flex flex-col"
        style={{ width: 'min(95vw, 1280px)', height: 'min(92vh, 900px)', maxWidth: '1280px' }}
      >
        {/* ── HEADER (fixed) ── */}
        <div className="px-7 py-4 border-b border-border flex items-center justify-between flex-shrink-0 bg-background">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-cyan-500 flex items-center justify-center shadow-[0_0_16px_rgba(124,58,237,0.3)]">
              <Sparkles size={20} className="text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold">{editingProduct ? 'Edit Product' : 'Product Builder Studio'}</h2>
              <p className="text-xs text-muted-foreground">{editingProduct ? `Editing: ${editingProduct.title}` : 'Create a professional product listing with live preview.'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Preview toggle for smaller screens */}
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 lg:hidden"
              onClick={() => setShowPreviewMobile((v) => !v)}
            >
              <Eye size={14} /> {showPreviewMobile ? 'Hide' : 'Preview'}
            </Button>
            <Button variant="ghost" size="icon" onClick={onClose} className="h-9 w-9">
              <X size={18} />
            </Button>
          </div>
        </div>

        {/* ── MAIN CONTENT (scrollable) ── */}
        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* LEFT — Form (65%) */}
          <div className={`flex-1 overflow-y-auto px-7 py-6 fv-scroll min-h-0 ${showPreviewMobile ? 'hidden lg:block' : ''}`}>
            {isEditingApproved && (
              <div className="mb-5 p-3.5 rounded-lg bg-amber-500/10 border border-amber-400/30 flex items-start gap-2.5">
                <AlertCircle size={16} className="text-amber-400 mt-0.5 flex-shrink-0" />
                <p className="text-xs text-amber-200 leading-relaxed">
                  <span className="font-medium">Warning:</span> Editing an approved product sends it back for admin review. It will be hidden from the marketplace until re-approved.
                </p>
              </div>
            )}

            <Tabs value={activeTab} onValueChange={setActiveTab}>
              {/* Horizontal pill tabs */}
              <TabsList className="bg-card/40 mb-6 flex-wrap h-auto gap-1 p-1 rounded-xl">
                <TabsTrigger value="details" className="gap-1.5 text-sm px-3.5 py-1.5 rounded-lg">
                  1. Details {detailsValid && <CheckCircle2 size={13} className="text-emerald-400" />}
                </TabsTrigger>
                <TabsTrigger value="demo" className="gap-1.5 text-sm px-3.5 py-1.5 rounded-lg">
                  2. Demo {demoValid && <CheckCircle2 size={13} className="text-emerald-400" />}
                </TabsTrigger>
                <TabsTrigger value="files" className="gap-1.5 text-sm px-3.5 py-1.5 rounded-lg">
                  3. Files {filesValid && <CheckCircle2 size={13} className="text-emerald-400" />}
                </TabsTrigger>
                <TabsTrigger value="review" className="gap-1.5 text-sm px-3.5 py-1.5 rounded-lg">
                  4. Review {detailsValid && <CheckCircle2 size={13} className="text-emerald-400" />}
                </TabsTrigger>
              </TabsList>

              {/* TAB 1: Details */}
              <TabsContent value="details" className="space-y-5 mt-0">
                <div>
                  <Label>Product Name <span className="text-rose-400">*</span></Label>
                  <Input
                    value={title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    className="glass mt-2"
                    placeholder="Example: AI Resume Builder Template Pack"
                  />
                  <p className="text-xs text-muted-foreground mt-2">This is the main name buyers will see in Marketplace.</p>
                </div>

                <div>
                  <Label>Product URL Slug <span className="text-rose-400">*</span></Label>
                  <div className="relative mt-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground pointer-events-none">/product/</span>
                    <Input
                      value={slug}
                      onChange={(e) => { setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '')); setSlugEdited(true) }}
                      className="glass pl-[68px]"
                      placeholder="ai-resume-builder-template-pack"
                    />
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">Lowercase, letters/numbers/hyphens. Auto-generated from name.</p>
                </div>

                <div>
                  <Label>Short Description <span className="text-rose-400">*</span></Label>
                  <Input
                    value={shortDescription}
                    onChange={(e) => setShortDescription(e.target.value)}
                    className="glass mt-2"
                    placeholder="One-line summary shown on product cards"
                    maxLength={140}
                  />
                  <p className="text-xs text-muted-foreground mt-2">{shortDescription.length}/140 characters</p>
                </div>

                <div>
                  <Label>Full Description <span className="text-rose-400">*</span></Label>
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={5}
                    className="glass mt-2"
                    placeholder="Detailed description of what buyers get. Min 120 characters recommended."
                  />
                  <p className="text-xs text-muted-foreground mt-2">{description.length} characters {description.length >= 120 && '✓'}</p>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <Label>Category <span className="text-rose-400">*</span></Label>
                    <Select value={category} onValueChange={setCategory}>
                      <SelectTrigger className="glass mt-1 w-full h-10">
                        <SelectValue placeholder="Select a category" />
                      </SelectTrigger>
                      <SelectContent className="max-h-72">
                        {CATEGORIES.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Product Type</Label>
                    <Select value={productType} onValueChange={setProductType}>
                      <SelectTrigger className="glass mt-1 w-full h-10">
                        <SelectValue placeholder="Select product type" />
                      </SelectTrigger>
                      <SelectContent className="max-h-72">
                        {PRODUCT_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <Label>Price (INR) <span className="text-rose-400">*</span></Label>
                    <Input
                      type="number"
                      min={0}
                      value={price}
                      onChange={(e) => setPrice(Math.max(0, Number(e.target.value)))}
                      className="glass mt-2"
                      disabled={isFree}
                    />
                  </div>
                  <div>
                    <Label>License Type</Label>
                    <Select value={licenseType} onValueChange={setLicenseType}>
                      <SelectTrigger className="glass mt-1 w-full h-10">
                        <SelectValue placeholder="Select license" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="personal">Personal</SelectItem>
                        <SelectItem value="commercial">Commercial</SelectItem>
                        <SelectItem value="extended">Extended</SelectItem>
                        <SelectItem value="enterprise">Enterprise</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <label className="flex items-center gap-2 text-sm">
                    <Switch checked={isFree} onCheckedChange={setIsFree} /> Free product
                    <HelpHint text="Buyers can download this product at no cost. The price field is hidden when this is on." />
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <Switch checked={commercialUse} onCheckedChange={setCommercialUse} /> Commercial use allowed
                    <HelpHint text="Turn this ON if buyers may use this product in business work, client projects, or paid/commercial projects. This does NOT allow them to resell, redistribute, share, upload, or claim your original product as their own." />
                  </label>
                </div>
                {/* Helper text below commercial use toggle */}
                <p className="text-xs text-muted-foreground -mt-3">
                  Commercial use means buyers can use the product in their own business/client work. It does not mean they can copy, resell, upload, redistribute, or share the original file.
                </p>

                {/* License Preview box — updates live */}
                <Card className="glass-card p-4 border-violet-400/20">
                  <h4 className="text-sm font-semibold mb-2 flex items-center gap-2">
                    <FileText size={14} className="text-violet-300" /> License Preview
                  </h4>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {commercialUse
                      ? 'Commercial Use License: Buyers may use this product in business work, client projects, or commercial projects. They may not resell, redistribute, upload, share, or claim the original product as their own.'
                      : 'Personal Use License: Buyers may use this product for personal learning, personal projects, or non-commercial use. They may not resell, redistribute, upload, share, or use it in paid/client/business projects.'}
                  </p>
                </Card>

                <div>
                  <Label>Tags (comma separated)</Label>
                  <Input
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                    className="glass mt-2"
                    placeholder="resume, ai, templates"
                  />
                </div>

                {/* Cover Design — Gradient + Upload Image */}
                <div>
                  <Label>Cover Design</Label>
                  {/* Mode toggle */}
                  <div className="flex gap-1.5 mt-2 mb-3 p-1 rounded-lg bg-card/40 w-fit">
                    <button
                      type="button"
                      onClick={() => setCoverMode('gradient')}
                      className={`px-3 py-1.5 rounded-md text-sm font-medium transition ${coverMode === 'gradient' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                    >
                      Gradient
                    </button>
                    <button
                      type="button"
                      onClick={() => setCoverMode('upload')}
                      className={`px-3 py-1.5 rounded-md text-sm font-medium transition ${coverMode === 'upload' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                    >
                      Upload Image
                    </button>
                  </div>

                  {/* Gradient picker */}
                  {coverMode === 'gradient' && (
                    <div className="flex flex-wrap gap-2">
                      {COVER_GRADIENTS.map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setCoverGradient(g)}
                          className={`w-12 h-12 rounded-lg ${coverGradient === g ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : ''}`}
                          style={{ background: g }}
                        />
                      ))}
                    </div>
                  )}

                  {/* Upload image */}
                  {coverMode === 'upload' && (
                    <div className="space-y-3">
                      {coverImageUrl ? (
                        // Show uploaded image with controls
                        <div className="space-y-3">
                          <div className="relative w-full max-w-sm aspect-[16/10] rounded-lg overflow-hidden border border-border">
                            <img src={coverImageUrl} alt="Cover preview" className="w-full h-full object-cover" />
                          </div>
                          <div className="flex gap-2 flex-wrap">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="gap-1.5"
                              disabled={uploadingCover}
                              onClick={() => document.getElementById('cover-image-input')?.click()}
                            >
                              {uploadingCover ? (
                                <><div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> Uploading…</>
                              ) : (
                                <><ImageIcon size={14} /> Change Image</>
                              )}
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="text-rose-300 gap-1.5"
                              onClick={() => { setCoverImageUrl(''); setCoverMode('gradient') }}
                            >
                              <X size={14} /> Remove & Use Gradient
                            </Button>
                          </div>
                        </div>
                      ) : (
                        // Upload dropzone
                        <div
                          className="border-2 border-dashed border-border rounded-lg p-6 text-center hover:border-primary/40 transition cursor-pointer"
                          onClick={() => document.getElementById('cover-image-input')?.click()}
                        >
                          <div className="w-12 h-12 mx-auto rounded-xl bg-violet-500/15 flex items-center justify-center mb-3">
                            <ImageIcon size={24} className="text-violet-300" />
                          </div>
                          <p className="text-sm font-medium">{uploadingCover ? 'Uploading…' : 'Click to upload or drag & drop'}</p>
                          <p className="text-xs text-muted-foreground mt-1">JPG, PNG, or WEBP · Recommended 1200×800 · Max 5MB</p>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="mt-3 gap-1.5"
                            disabled={uploadingCover}
                            onClick={(e) => { e.stopPropagation(); document.getElementById('cover-image-input')?.click() }}
                          >
                            <ImageIcon size={14} /> Choose Cover Image
                          </Button>
                        </div>
                      )}
                      <input
                        id="cover-image-input"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0]
                          if (!file) return
                          // Validate type
                          if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
                            toast({ title: 'Invalid file type', description: 'Please upload JPG, PNG, or WEBP under 5MB.', variant: 'destructive' })
                            return
                          }
                          // Validate size
                          if (file.size > 5 * 1024 * 1024) {
                            toast({ title: 'File too large', description: 'Please upload an image under 5MB.', variant: 'destructive' })
                            return
                          }
                          setUploadingCover(true)
                          try {
                            // Direct-to-storage in supabase mode, legacy relay in local mode
                            const asset = await uploadProductAsset('cover', file, slug || slugify(title) || 'temp')
                            if (!asset.url) throw new Error('No cover URL returned')
                            setCoverImageUrl(asset.url)
                            toast({ title: 'Cover image uploaded', description: 'Your cover image is ready.' })
                          } catch (err) {
                            toast({ title: 'Upload failed', description: err instanceof Error ? err.message : 'Could not upload image. Please try again.', variant: 'destructive' })
                          } finally {
                            setUploadingCover(false)
                          }
                          // Reset input so same file can be re-selected
                          e.target.value = ''
                        }}
                      />
                      <p className="text-xs text-muted-foreground">
                        Upload a clean product cover image. This appears in Marketplace and Product Details.
                      </p>
                      <p className="text-xs text-amber-300/70">
                        Use only images you own or have permission to use.
                      </p>
                    </div>
                  )}
                </div>
              </TabsContent>

              {/* TAB 2: Demo / Preview */}
              <TabsContent value="demo" className="space-y-6 mt-0">
                {/* Smart demo suggestion */}
                {DEMO_SUGGESTIONS[productType] && (
                  <div className="p-3 rounded-lg bg-violet-500/10 border border-violet-400/20 flex items-start gap-2">
                    <Sparkles size={14} className="text-violet-300 mt-0.5 flex-shrink-0" />
                    <p className="text-xs text-violet-200">{DEMO_SUGGESTIONS[productType]}</p>
                  </div>
                )}

                <div>
                  <Label>Preview Type</Label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
                    {PREVIEW_TYPES.map((pt) => {
                      const Icon = pt.icon
                      return (
                        <button
                          key={pt.value}
                          type="button"
                          onClick={() => setPreviewType(pt.value)}
                          className={`p-3 rounded-lg border text-left transition ${previewType === pt.value ? 'border-primary bg-primary/10' : 'border-border glass hover:border-primary/50'}`}
                        >
                          <Icon size={16} className="mb-1" />
                          <div className="text-xs font-medium">{pt.label}</div>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {previewType === 'images' && (
                  <div>
                    <Label>Preview Image URLs</Label>
                    <div className="flex gap-2 mt-1">
                      <Input
                        value={imageUrlInput}
                        onChange={(e) => setImageUrlInput(e.target.value)}
                        className="glass flex-1"
                        placeholder="https://example.com/image.png"
                      />
                      <Button type="button" size="sm" onClick={addImageUrl}>Add</Button>
                    </div>
                    {previewImages.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {previewImages.map((url, i) => (
                          <div key={i} className="relative w-20 h-20 rounded-lg overflow-hidden border border-border group">
                            <img src={url} alt="" className="w-full h-full object-cover" />
                            <button
                              type="button"
                              onClick={() => setPreviewImages(previewImages.filter((_, idx) => idx !== i))}
                              className="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-500/80 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition"
                            >
                              <X size={10} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <p className="text-xs text-muted-foreground mt-2">Add 2-3 preview images showing the final design.</p>
                  </div>
                )}

                {previewType === 'sample_text' && (
                  <div>
                    <Label>Sample Text</Label>
                    <Textarea
                      value={previewText}
                      onChange={(e) => setPreviewText(e.target.value)}
                      rows={6}
                      className="glass mt-2"
                      placeholder="Add a sample part of your product — a few paragraphs, a chapter excerpt, or example content."
                    />
                    <p className="text-xs text-muted-foreground mt-2">Buyers will see this text in the Preview tab on the product page.</p>
                  </div>
                )}

                {previewType === 'sample_pdf' && (
                  <div className="space-y-3">
                    <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-400/30 flex items-start gap-2">
                      <AlertCircle size={14} className="text-amber-400 mt-0.5 flex-shrink-0" />
                      <p className="text-xs text-amber-200">Do not upload the full paid product as preview. Upload only first 2-3 pages.</p>
                    </div>
                    <input
                      id="preview-pdf-input"
                      type="file"
                      accept="application/pdf"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        if (file.type !== 'application/pdf') {
                          toast({ title: 'Invalid file type', description: 'Please upload a PDF file.', variant: 'destructive' })
                          return
                        }
                        if (file.size > 10 * 1024 * 1024) {
                          toast({ title: 'File too large', description: 'Preview PDF max size is 10MB.', variant: 'destructive' })
                          return
                        }
                        setUploadingPreview(true)
                        try {
                          const asset = await uploadProductAsset('preview', file, slug || slugify(title) || 'temp')
                          setPreviewUrl(asset.url || asset.path)
                          toast({ title: 'Preview PDF uploaded', description: `${asset.fileName} attached as preview.` })
                        } catch (err) {
                          toast({ title: 'Upload failed', description: err instanceof Error ? err.message : 'Could not upload preview PDF.', variant: 'destructive' })
                        } finally {
                          setUploadingPreview(false)
                        }
                        e.target.value = ''
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      disabled={uploadingPreview}
                      onClick={() => document.getElementById('preview-pdf-input')?.click()}
                    >
                      {uploadingPreview ? (
                        <><div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> Uploading…</>
                      ) : (
                        <><FileText size={14} /> Upload Preview PDF</>
                      )}
                    </Button>
                    {previewUrl && previewType === 'sample_pdf' && (
                      <p className="text-xs text-emerald-300">✓ Preview PDF attached</p>
                    )}
                  </div>
                )}

                {previewType === 'media' && (
                  <div className="space-y-3">
                    <div>
                      <Label>Preview Video/Audio URL</Label>
                      <Input
                        value={previewUrl}
                        onChange={(e) => setPreviewUrl(e.target.value)}
                        className="glass mt-2"
                        placeholder="https://youtube.com/watch?v=... or https://example.com/preview.mp4"
                      />
                    </div>
                    <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-400/30 flex items-start gap-2">
                      <AlertCircle size={14} className="text-amber-400 mt-0.5 flex-shrink-0" />
                      <p className="text-xs text-amber-200">Use only a short sample, not full product.</p>
                    </div>
                  </div>
                )}

                {previewType === 'live_demo_url' && (
                  <div>
                    <Label>Live Demo URL</Label>
                    <Input
                      value={previewUrl}
                      onChange={(e) => setPreviewUrl(e.target.value)}
                      className="glass mt-2"
                      placeholder="https://your-demo-site.com"
                    />
                    <p className="text-xs text-muted-foreground mt-2">Buyers will see an "Open Live Demo" button on the product page.</p>
                  </div>
                )}

                {previewType === 'readme' && (
                  <div>
                    <Label>README / Documentation</Label>
                    <Textarea
                      value={readmePreview}
                      onChange={(e) => setReadmePreview(e.target.value)}
                      rows={8}
                      className="glass mt-2 font-mono text-xs"
                      placeholder="# Product Name\n\n## Overview\nDescribe what this product does...\n\n## Features\n- Feature 1\n- Feature 2"
                    />
                    <p className="text-xs text-muted-foreground mt-2">Markdown-style formatting supported. Buyers will see a clean documentation preview.</p>
                  </div>
                )}

                {previewType === 'none' && (
                  <div className="p-4 rounded-lg bg-white/5 border border-border text-center">
                    <p className="text-sm text-muted-foreground">No demo preview will be shown. Buyers can still read the description, reviews, and seller info.</p>
                  </div>
                )}
              </TabsContent>

              {/* TAB 3: Files & License */}
              <TabsContent value="files" className="space-y-6 mt-0">
                <Card className="glass-card p-4">
                  <h4 className="font-semibold mb-2 flex items-center gap-2"><Lock size={14} /> Paid Product File</h4>
                  <p className="text-xs text-muted-foreground mb-3">
                    This is the file buyers receive after purchase. Stored in a private bucket, delivered via signed URL.
                    Do not upload this as the public demo.
                  </p>
                  <div className="flex items-center gap-3 flex-wrap">
                    <input
                      id="paid-file-input"
                      type="file"
                      accept=".zip,.pdf,.mp4,.mp3,.txt,.md,.docx"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        // Validate size (100MB max for paid files)
                        if (file.size > 100 * 1024 * 1024) {
                          toast({ title: 'File too large', description: 'Max file size is 100MB.', variant: 'destructive' })
                          return
                        }
                        setUploadingPaidFile(true)
                        try {
                          const asset = await uploadProductAsset('paid', file, slug || slugify(title) || 'temp')
                          setPaidFileName(asset.fileName)
                          setPaidFilePath(asset.path)
                          setPaidFileSize(asset.fileSize)
                          setPaidFileType(asset.mimeType || 'application/octet-stream')
                          toast({ title: 'Paid file uploaded', description: `${asset.fileName} attached. This file is private — only accessible after purchase.` })
                        } catch (err) {
                          toast({ title: 'Upload failed', description: err instanceof Error ? err.message : 'Could not upload paid file.', variant: 'destructive' })
                        } finally {
                          setUploadingPaidFile(false)
                        }
                        e.target.value = ''
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      disabled={uploadingPaidFile}
                      onClick={() => document.getElementById('paid-file-input')?.click()}
                    >
                      {uploadingPaidFile ? (
                        <><div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> Uploading…</>
                      ) : (
                        <><FileText size={14} /> {paidFileName ? 'Replace File' : 'Attach File'}</>
                      )}
                    </Button>
                    {paidFileName && (
                      <div className="text-xs">
                        <p className="text-emerald-300">✓ {paidFileName}</p>
                        <p className="text-muted-foreground">{paidFileSize > 0 ? `${(paidFileSize / 1024 / 1024).toFixed(1)} MB` : ''} · {paidFileType || 'file'}</p>
                      </div>
                    )}
                    {paidFileName && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-rose-300 gap-1.5"
                        onClick={() => { setPaidFileName(''); setPaidFilePath(''); setPaidFileSize(0); setPaidFileType('') }}
                      >
                        <X size={12} /> Remove
                      </Button>
                    )}
                  </div>
                </Card>

                <Card className="glass-card p-4">
                  <h4 className="font-semibold mb-3">License & Refund</h4>
                  <div className="space-y-3">
                    <div>
                      <Label>License Type</Label>
                      <Select value={licenseType} onValueChange={setLicenseType}>
                        <SelectTrigger className="glass mt-1 w-full h-10">
                          <SelectValue placeholder="Select license" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="personal">Personal Use</SelectItem>
                          <SelectItem value="commercial">Commercial Use</SelectItem>
                          <SelectItem value="extended">Extended License</SelectItem>
                          <SelectItem value="enterprise">Enterprise License</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <label className="flex items-center gap-2 text-sm">
                      <Switch checked={commercialUse} onCheckedChange={setCommercialUse} /> Commercial use allowed
                    </label>
                    <div>
                      <Label>Refund Policy (optional)</Label>
                      <Textarea
                        value={refundPolicy}
                        onChange={(e) => setRefundPolicy(e.target.value)}
                        rows={2}
                        className="glass mt-2"
                        placeholder="e.g. Refunds available within 7 days if files are corrupted."
                      />
                    </div>
                  </div>
                </Card>
              </TabsContent>

              {/* TAB 4: Review & Submit */}
              <TabsContent value="review" className="space-y-6 mt-0">
                <Card className="glass-card p-5">
                  <h4 className="font-semibold mb-3 flex items-center gap-2"><CheckCircle2 size={16} className="text-emerald-400" /> Submission Checklist</h4>
                  {validationErrors.length === 0 ? (
                    <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-400/30">
                      <CheckCircle2 size={16} className="text-emerald-400" />
                      <p className="text-sm text-emerald-200">All required fields are complete. Ready to submit!</p>
                    </div>
                  ) : (
                    <ul className="space-y-1.5">
                      {validationErrors.map((err, i) => (
                        <li key={i} className="flex items-center gap-2 text-sm text-rose-300">
                          <AlertCircle size={14} className="flex-shrink-0" /> {err}
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>

                <Card className="glass-card p-5">
                  <h4 className="font-semibold mb-3">Summary</h4>
                  <dl className="text-sm space-y-2">
                    <div className="flex justify-between"><dt className="text-muted-foreground">Product Name</dt><dd className="font-medium">{title || '—'}</dd></div>
                    <div className="flex justify-between"><dt className="text-muted-foreground">Category</dt><dd>{getCategoryName(category)}</dd></div>
                    <div className="flex justify-between"><dt className="text-muted-foreground">Price</dt><dd className="font-medium">{isFree ? 'Free' : formatMoney(price)}</dd></div>
                    <div className="flex justify-between"><dt className="text-muted-foreground">License</dt><dd className="capitalize">{licenseType}</dd></div>
                    <div className="flex justify-between"><dt className="text-muted-foreground">Demo</dt><dd>{previewType === 'none' ? 'No demo' : PREVIEW_TYPES.find((p) => p.value === previewType)?.label}</dd></div>
                    <div className="flex justify-between"><dt className="text-muted-foreground">Paid File</dt><dd>{paidFileName ? '✓ Attached' : 'Not attached'}</dd></div>
                    <div className="flex justify-between"><dt className="text-muted-foreground">Quality Score</dt><dd className="font-bold text-violet-300">{qualityScore}%</dd></div>
                  </dl>
                </Card>
              </TabsContent>
            </Tabs>
          </div>

          {/* RIGHT — Live Preview (35%) — hidden on mobile unless toggled */}
          <div className={`lg:w-[35%] lg:border-l border-border bg-card/20 overflow-y-auto fv-scroll min-h-0 flex-shrink-0 ${showPreviewMobile ? 'block w-full' : 'hidden lg:block'}`}>
            <div className="px-5 py-4 sticky top-0 bg-background z-10 border-b border-border">
              <div className="flex items-center gap-2 mb-0.5">
                <Eye size={15} className="text-violet-300" />
                <h3 className="font-semibold text-sm">Live Marketplace Preview</h3>
              </div>
              <p className="text-xs text-muted-foreground">This is how buyers will see your product card. Updates as you type.</p>
            </div>

            <div className="px-5 py-5 space-y-4">
              {/* Preview card — uses cover image if uploaded, otherwise gradient */}
              <Card className="holo-card glow-border overflow-hidden flex flex-col">
                <div
                  className="aspect-[16/10] w-full relative flex-shrink-0"
                  style={coverMode === 'upload' && coverImageUrl
                    ? { backgroundImage: `url(${coverImageUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' }
                    : { background: coverGradient || 'linear-gradient(135deg,#312e81,#0e7490)' }
                  }
                >
                  <div className="absolute inset-0 bg-black/30" />
                  <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1">
                    {isFree && <Badge className="bg-emerald-500/90 text-black border-0 font-semibold text-[10px]">Free</Badge>}
                    {!isFree && price > 0 && <Badge className="bg-amber-500/90 text-black border-0 font-semibold text-[10px]">★ Featured</Badge>}
                  </div>
                  <div className="absolute top-2.5 right-2.5 flex flex-col gap-1 items-end">
                    {previewType !== 'none' && (
                      <Badge variant="secondary" className="bg-amber-500/80 text-black border-0 backdrop-blur-sm gap-0.5 text-[10px] font-semibold">
                        <Eye size={9} /> Demo
                      </Badge>
                    )}
                    <Badge variant="secondary" className="bg-black/55 text-white border-0 backdrop-blur-sm gap-0.5 text-[10px]">
                      <Lock size={9} /> Secure
                    </Badge>
                  </div>
                  <div className="absolute bottom-2.5 left-2.5">
                    <Badge variant="secondary" className="bg-black/55 text-white border-0 backdrop-blur-sm text-[10px]">
                      {getCategoryName(category) || 'No category'}
                    </Badge>
                  </div>
                </div>
                <div className="p-4 flex flex-col flex-1">
                  <h3 className="font-semibold leading-tight line-clamp-2 min-h-[2.5rem] text-sm">
                    {title || 'Untitled product'}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1.5 line-clamp-2 leading-relaxed">
                    {shortDescription || 'Add a short description'}
                  </p>
                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-border/40">
                    <span className="text-base font-bold">
                      {isFree ? <span className="text-emerald-400">Free</span> : formatMoney(price)}
                    </span>
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={11} className="text-muted-foreground/30" />)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 mt-2 text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1"><Download size={10} /> 0 sold</span>
                    <span className="inline-flex items-center gap-1 truncate">by <span className="text-foreground/80">{storeName || 'Your Store'}</span></span>
                  </div>
                  {tags.split(',').filter(Boolean).length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-3 pt-3 border-t border-border/40">
                      {tags.split(',').filter(Boolean).slice(0, 3).map((t, i) => (
                        <Badge key={i} variant="outline" className="text-[9px] py-0 px-1.5">{t.trim()}</Badge>
                      ))}
                    </div>
                  )}
                </div>
              </Card>

              {/* Badges */}
              <div className="flex flex-wrap gap-1.5">
                {previewType !== 'none' && <Badge variant="outline" className="border-amber-400/30 text-amber-300 gap-1 text-[10px]"><Eye size={10} /> Demo</Badge>}
                <Badge variant="outline" className="border-emerald-400/30 text-emerald-300 gap-1 text-[10px]"><Lock size={10} /> Secure</Badge>
                <Badge variant="outline" className="border-cyan-400/30 text-cyan-300 gap-1 text-[10px]"><FileText size={10} /> License</Badge>
                {commercialUse && <Badge variant="outline" className="border-violet-400/30 text-violet-300 gap-1 text-[10px]"><ShieldCheck size={10} /> Commercial</Badge>}
              </div>

              {/* Quality score */}
              <Card className="glass-card p-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-sm font-semibold">Listing Quality</h4>
                  <span className={`text-base font-bold ${qualityScore >= 70 ? 'text-emerald-300' : qualityScore >= 40 ? 'text-amber-300' : 'text-rose-300'}`}>{qualityScore}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-white/5 overflow-hidden mb-2.5">
                  <div className={`h-full rounded-full transition-all ${qualityScore >= 70 ? 'bg-emerald-500' : qualityScore >= 40 ? 'bg-amber-500' : 'bg-rose-500'}`} style={{ width: `${qualityScore}%` }} />
                </div>
                <p className="text-xs text-muted-foreground mb-2">{qualityScore >= 70 ? 'Great listing! Ready to publish.' : qualityScore >= 40 ? 'Good start. Add more details.' : 'Add more details to improve.'}</p>
                <div className="space-y-1.5 text-xs">
                  <QualityRow ok={title.length >= 8} label="Product name" />
                  <QualityRow ok={shortDescription.length >= 30} label="Short description" />
                  <QualityRow ok={description.length >= 120} label="Description 120+ chars" />
                  <QualityRow ok={!!category} label="Category selected" />
                  <QualityRow ok={!!coverGradient || !!coverImageUrl} label="Cover selected" />
                  <QualityRow ok={tags.split(',').filter(Boolean).length >= 3} label="3+ tags" />
                  <QualityRow ok={previewType !== 'none'} label="Demo preview" />
                  <QualityRow ok={!!paidFileName} label="Paid file" />
                </div>
              </Card>
            </div>
          </div>
        </div>

        {/* ── FOOTER (fixed) ── */}
        <div className="px-6 py-3 border-t border-border flex items-center justify-between flex-shrink-0 bg-background">
          <div className="flex items-center gap-2 text-sm flex-shrink-0">
            <span className="text-muted-foreground hidden sm:inline">Status:</span>
            <Badge variant="outline" className={`${validationErrors.length === 0 ? 'border-emerald-400/30 text-emerald-300' : 'border-amber-400/30 text-amber-300'}`}>
              {validationErrors.length === 0 ? 'Ready for Review' : 'Needs info'}
            </Badge>
            {/* Show missing count if not ready */}
            {validationErrors.length > 0 && (
              <span className="text-xs text-muted-foreground hidden md:inline">{validationErrors.length} field{validationErrors.length === 1 ? '' : 's'} missing</span>
            )}
          </div>
          <div className="flex gap-2 flex-shrink-0">
            <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
            <Button
              variant="outline"
              size="sm"
              disabled={saving || !title.trim()}
              onClick={() => handleSave('draft')}
              className="gap-1.5"
              title={!title.trim() ? 'Add product name to save draft' : ''}
            >
              <Save size={14} /> <span className="whitespace-nowrap">{saving ? 'Saving…' : 'Save Draft'}</span>
            </Button>
            <Button
              size="sm"
              disabled={saving || validationErrors.length > 0}
              onClick={() => handleSave('pending')}
              className="gap-1.5 bg-gradient-to-r from-violet-600 to-cyan-600 hover:from-violet-500 hover:to-cyan-500"
              title={validationErrors.length > 0 ? validationErrors.join('\n') : ''}
            >
              <Send size={14} /> <span className="whitespace-nowrap">{saving ? 'Submitting…' : 'Submit for Review'}</span>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function QualityRow({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div className="flex items-center gap-2">
      {ok ? (
        <CheckCircle2 size={12} className="text-emerald-400 flex-shrink-0" />
      ) : (
        <div className="w-3 h-3 rounded-full border border-muted-foreground/40 flex-shrink-0" />
      )}
      <span className={ok ? 'text-foreground/80' : 'text-muted-foreground'}>{label}</span>
    </div>
  )
}

function HelpHint({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative inline-flex">
      <button
        type="button"
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen((v) => !v) }}
        onBlur={() => setOpen(false)}
        className="text-muted-foreground/50 hover:text-muted-foreground transition"
      >
        <HelpCircle size={13} />
      </button>
      {open && (
        <div
          className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 p-2.5 rounded-lg bg-popover border border-border shadow-xl text-xs text-foreground/90 leading-relaxed"
          onClick={(e) => e.stopPropagation()}
        >
          {text}
          <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px w-2 h-2 bg-popover border-r border-b border-border rotate-45" />
        </div>
      )}
    </div>
  )
}
