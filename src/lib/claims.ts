// FileVerse — copyright claim helpers.
// CopyrightClaim.productId is a plain scalar in the schema (no Prisma relation),
// so routes that need product info on claims stitch it in with this helper.

import { db } from './db'

export async function attachProductsToClaims<T extends { productId: string }>(
  claims: T[],
): Promise<(T & { product: { id: string; title: string; slug: string; status: string } | null })[]> {
  if (!claims.length) return []
  const ids = [...new Set(claims.map((c) => c.productId))]
  const products = await db.product.findMany({
    where: { id: { in: ids } },
    select: { id: true, title: true, slug: true, status: true },
  })
  const map = new Map(products.map((p) => [p.id, p]))
  return claims.map((c) => ({ ...c, product: map.get(c.productId) || null }))
}
