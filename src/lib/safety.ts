// FileVerse — trust & safety helpers (no fake AI claims)

const SUSPICIOUS_KEYWORDS = [
  'cracked',
  'pirated',
  'warez',
  'nulled',
  'leaked',
  'stolen',
  'free download premium',
  'carding',
  'fraud',
  'scam',
  'phishing',
  'malware',
  'trojan',
  'keylogger',
  'fake id',
  'fake government',
  'counterfeit',
]

const BANNED_CATEGORIES = ['weapons', 'drugs', 'illegal', 'stolen_goods']

export function normalizeText(text: string): string {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function calculateSimilarity(a: string, b: string): number {
  const x = normalizeText(a)
  const y = normalizeText(b)
  if (!x || !y) return 0
  if (x === y) return 1
  const setX = new Set(x.split(' '))
  const setY = new Set(y.split(' '))
  let inter = 0
  setX.forEach((w) => {
    if (setY.has(w)) inter += 1
  })
  const union = setX.size + setY.size - inter
  return union === 0 ? 0 : inter / union
}

export function detectSuspiciousKeywords(product: { title?: string; description?: string; tags?: string[] }): string[] {
  const text = `${product.title || ''} ${product.description || ''} ${(product.tags || []).join(' ')}`
  const norm = normalizeText(text)
  return SUSPICIOUS_KEYWORDS.filter((k) => norm.includes(k))
}

export function detectDuplicateProduct(
  product: { title?: string },
  existing: { title: string }[],
): { isDuplicate: boolean; similarity: number; matchedTitle?: string } {
  const title = product.title || ''
  let best = 0
  let matchedTitle: string | undefined
  for (const ex of existing) {
    const sim = calculateSimilarity(title, ex.title)
    if (sim > best) {
      best = sim
      matchedTitle = ex.title
    }
  }
  return { isDuplicate: best >= 0.85, similarity: best, matchedTitle }
}

export function calculateListingQualityScore(product: {
  title?: string
  description?: string
  coverImageUrl?: string
  previewUrl?: string
  shortDescription?: string
  tags?: string[]
}): number {
  let score = 0
  if ((product.title || '').length >= 8) score += 20
  if ((product.shortDescription || '').length >= 30) score += 15
  if ((product.description || '').length >= 120) score += 25
  if (product.coverImageUrl) score += 15
  if (product.previewUrl) score += 15
  if ((product.tags || []).length >= 3) score += 10
  return Math.min(100, score)
}

export function calculateBasicSellerRisk(opts: {
  refunds: number
  disputes: number
  reports: number
  sales: number
}): { score: number; level: 'low' | 'medium' | 'high'; reasons: string[] } {
  const sales = Math.max(1, opts.sales)
  const refundRate = opts.refunds / sales
  const disputeRate = opts.disputes / sales
  const reportRate = opts.reports / sales
  let score = 100
  const reasons: string[] = []
  if (refundRate > 0.2) {
    score -= 30
    reasons.push('High refund rate')
  } else if (refundRate > 0.1) {
    score -= 15
    reasons.push('Elevated refund rate')
  }
  if (disputeRate > 0.05) {
    score -= 25
    reasons.push('Disputes reported')
  }
  if (reportRate > 0.1) {
    score -= 20
    reasons.push('Multiple buyer reports')
  }
  score = Math.max(0, score)
  const level: 'low' | 'medium' | 'high' = score >= 70 ? 'low' : score >= 40 ? 'medium' : 'high'
  return { score, level, reasons }
}

export function isCategoryBanned(category?: string): boolean {
  if (!category) return false
  return BANNED_CATEGORIES.includes(category.toLowerCase())
}

export function countExternalLinks(text?: string): number {
  if (!text) return 0
  const matches = text.match(/https?:\/\/[^\s]+/g)
  return matches ? matches.length : 0
}
