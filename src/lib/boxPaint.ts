// FileVerse: the paint on a product's box.

export const BOX_PAINTS = ['#ff5a36', '#2f86a8', '#ffc22e', '#58b368', '#0d2c44'] as const

/** How a paint is stored in a product's cover fields, which hold CSS backgrounds. */
export const paintToCover = (paint: string) => `linear-gradient(${paint},${paint})`

const isImage = (url?: string | null): url is string => !!url && /^(https?:|data:|\/)/.test(url)

interface Cover {
  title?: string
  coverImageUrl?: string | null
  coverGradient?: string | null
}

export const getCoverImage = (product: Cover) => (isImage(product.coverImageUrl) ? product.coverImageUrl : null)

/**
 * The seller's chosen paint. Products made before there were boxes have other
 * gradients; those always get the same paint, picked from their title.
 */
export function getBoxPaint(product: Cover): string {
  const stored = `${product.coverGradient || ''} ${product.coverImageUrl || ''}`.toLowerCase()
  const chosen = BOX_PAINTS.find((paint) => stored.includes(paintToCover(paint)))
  if (chosen) return chosen
  let hash = 0
  for (const char of product.title || '') hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return BOX_PAINTS[hash % BOX_PAINTS.length]
}

/** Text that stays readable on a paint. */
export const inkOn = (paint: string) => (paint === '#0d2c44' || paint === '#2f86a8' ? '#ffffff' : '#0d2c44')

/** A store's logo colours, from the colour its owner picked. */
export function getStoreColors(store: { storeName?: string | null; bannerGradient?: string | null }) {
  const paint = getBoxPaint({ title: store.storeName ?? '', coverGradient: store.bannerGradient })
  return { background: paint, color: inkOn(paint) }
}
