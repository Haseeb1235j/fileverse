# FileVerse

Next.js marketplace application with Prisma persistence, demo/local payment mode, and optional Stripe, Razorpay, and Supabase integrations.

## Stack

- Framework: Next.js app router, React, TypeScript
- UI: Tailwind CSS, Radix UI, Lucide React, Framer Motion
- Data: Prisma with SQLite for local development; PostgreSQL recommended for production
- Payments: demo mode by default; Stripe and Razorpay integrations available through environment variables
- Storage: local demo storage by default; Supabase Storage supported for production

## Requirements

- Node.js 20+
- npm 10+
- A database URL supported by Prisma
- Bun is only needed for the existing seed scripts that use `bun run`

## Environment

Copy `.env.example` to `.env` and replace placeholders with local or production values. Never commit `.env` or `.env.local`.

Core variables:

- `DATABASE_URL`
- `SESSION_SECRET`
- `APP_URL`
- `PAYMENT_MODE`
- `PLATFORM_FEE_PERCENT`
- `STORAGE_MODE`
- `MAX_UPLOAD_MB`

Optional integration variables:

- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `STRIPE_PUBLISHABLE_KEY`
- `STRIPE_CONNECT_WEBHOOK_SECRET`
- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

Production seed variables:

- `SEED_DEMO_DATA`
- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`
- `SELLER_EMAIL`
- `SELLER_PASSWORD`

## Install

```bash
npm install
```

Generate Prisma client:

```bash
npm run db:generate
```

Create/update the database schema:

```bash
npm run db:push
```

## Run

```bash
npm run dev
```

The app runs on `http://localhost:3000`.

## Build

```bash
npm run build
npm start
```

The build uses Next.js standalone output and then runs `scripts/copy-standalone.mjs`.

## Deployment Notes

Set production environment variables in the hosting provider rather than committing them. Use PostgreSQL for production, configure payment webhooks for the active payment provider, and use Supabase Storage when `STORAGE_MODE=supabase`.

Do not commit `.env`, `.env.local`, `.next`, `node_modules`, `.vercel`, SQLite databases, or generated TypeScript build info.

## Licence

FileVerse is released under the [MIT Licence](LICENSE). Copyright (c) 2026 Mohammad Haseeb.
