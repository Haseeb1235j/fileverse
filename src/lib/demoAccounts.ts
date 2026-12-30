// FileVerse — sample accounts created by `npm run db:seed` and offered as
// one-click logins. These passwords are public: never reuse them.

export const DEMO_STORE_SLUG = 'fileverse-sample-store'

export const DEMO_ACCOUNTS = {
  buyer: { email: 'buyer@fileverse.demo', password: 'buyer123' },
  seller: { email: 'seller@fileverse.demo', password: 'seller123' },
  // Only ever created in a local database (see prisma/seed.ts).
  admin: { email: 'admin@fileverse.demo', password: 'admin123' },
} as const

export type DemoRole = keyof typeof DEMO_ACCOUNTS

// The admin shortcut is for local development only.
export const DEMO_ROLES: DemoRole[] =
  process.env.NODE_ENV === 'production' ? ['buyer', 'seller'] : ['buyer', 'seller', 'admin']
