// FileVerse — categories in the database (server only)

import { db } from './db'
import { CATEGORIES } from './categories'
import { FriendlyError } from './errors'

/** Fill an empty categories table, so a new database works without seeding it. */
export async function ensureCategories(): Promise<void> {
  if ((await db.category.count()) > 0) return
  await db.category.createMany({
    data: CATEGORIES.map(({ id, name, description, icon }) => ({ id, name, description, icon })),
    skipDuplicates: true,
  })
}

/** The category id to store on a product, or null when none was chosen. */
export async function resolveCategoryId(category: string): Promise<string | null> {
  if (!category) return null
  await ensureCategories()
  const found = await db.category.findUnique({ where: { id: category } })
  if (!found) throw new FriendlyError('INVALID_CATEGORY', 'Please choose one of the listed categories.', 400)
  return found.id
}
