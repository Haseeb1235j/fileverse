// FileVerse — SEO helpers (browser-side metadata updates)

export function setPageMeta(opts: { title?: string; description?: string; image?: string }) {
  if (typeof document === 'undefined') return
  if (opts.title) document.title = opts.title
  if (opts.description) {
    let tag = document.querySelector('meta[name="description"]')
    if (!tag) {
      tag = document.createElement('meta')
      tag.setAttribute('name', 'description')
      document.head.appendChild(tag)
    }
    tag.setAttribute('content', opts.description)
  }
  if (opts.image) {
    let tag = document.querySelector('meta[property="og:image"]')
    if (!tag) {
      tag = document.createElement('meta')
      tag.setAttribute('property', 'og:image')
      document.head.appendChild(tag)
    }
    tag.setAttribute('content', opts.image)
  }
}

export function buildProductSeo(product: { title: string; shortDescription?: string; coverImageUrl?: string }) {
  return {
    title: `${product.title} — FileVerse`,
    description: product.shortDescription || `Buy ${product.title} securely on FileVerse.`,
    image: product.coverImageUrl,
  }
}

export function buildStoreSeo(seller: { storeName: string; storeDescription?: string; bannerUrl?: string }) {
  return {
    title: `${seller.storeName} — Store on FileVerse`,
    description: seller.storeDescription || `Visit ${seller.storeName} on FileVerse.`,
    image: seller.bannerUrl,
  }
}

export function buildMarketplaceSeo() {
  return {
    title: 'Marketplace — FileVerse',
    description: 'Discover premium digital products: templates, prompts, ebooks, code kits, and more.',
  }
}
