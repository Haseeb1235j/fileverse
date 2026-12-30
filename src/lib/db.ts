import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createClient> | undefined
}

function createClient() {
  return new PrismaClient({
    log: [],
    // Where a paid file is stored is private. Only the seller's own editing
    // routes ask for it, with `omit: { paidFilePath: false }`.
    omit: { product: { paidFilePath: true } },
  })
}

export const db = globalForPrisma.prisma ?? createClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db