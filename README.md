# FileVerse

A marketplace for digital products. Sellers upload files and list them, admins review the listings, and buyers purchase and download them with a licence key.

[![CI](https://github.com/Haseeb1235j/fileverse/actions/workflows/ci.yml/badge.svg)](https://github.com/Haseeb1235j/fileverse/actions/workflows/ci.yml)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE)

**Live site:** https://fileverse-alpha.vercel.app (runs in demo mode: purchases are simulated and nobody is charged)

## What it does

- **Buyers** browse and search products, buy them, and download them from their library. Each purchase comes with a receipt and a licence key, and buyers can ask for a refund or leave a review.
- **Sellers** open a store, upload product files, submit listings for review, and see their sales and earnings.
- **Admins** approve or reject listings and handle refunds, reports and copyright claims.
- **Paid files stay private.** The server checks the purchase before every download.
- **Payments** run in demo mode by default. Stripe and Razorpay are built in and need your own keys.

FileVerse is at an early stage. See the [changelog](CHANGELOG.md) for what has changed and the [roadmap](ROADMAP.md) for known gaps.

## Screenshots

<!-- Save images in docs/screenshots/ and replace the lines below, for example:
![Marketplace](docs/screenshots/marketplace.png) -->

| Page | Screenshot |
| --- | --- |
| Marketplace | _Coming soon_ |
| Product page | _Coming soon_ |
| Seller dashboard | _Coming soon_ |

## Tech stack

| Part | Built with |
| --- | --- |
| App and API | Next.js 16 (App Router), React 19, TypeScript |
| Interface | Tailwind CSS 4, Radix UI, Framer Motion |
| Database | PostgreSQL with Prisma 6 |
| File storage | Local disk in development, Supabase Storage when hosted |
| Payments | Demo mode, Stripe or Razorpay |
| Tests and CI | Vitest, GitHub Actions |

## Run it locally

You need [Node.js](https://nodejs.org) 22.12 or newer (an LTS version: 22 or 24) and Git. You do not need to install PostgreSQL or Docker.

```bash
git clone https://github.com/Haseeb1235j/fileverse.git
cd fileverse
npm ci
```

Copy `.env.example` to `.env`. Its values work as they are for local development.

```bash
cp .env.example .env
```

Start the database and leave it running. The first start takes up to a minute.

```bash
npm run db:start
```

In a second terminal, create the tables, add the sample data and start the app:

```bash
npm run db:push
npm run db:seed
npm run dev
```

Open http://localhost:3000. You should see five products marked `[Sample]`. The sign-in page has one-click buttons for the sample buyer, seller and admin.

Already have a PostgreSQL server? Skip `db:start` and set `DATABASE_URL` in `.env`.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app for development |
| `npm run build`, then `npm start` | Build and run the production version |
| `npm test` | Run the tests on a temporary PostgreSQL |
| `npm run lint` | Check the code with ESLint |
| `npm run typecheck` | Check the types |
| `npm run db:start` | Start the local PostgreSQL (data in `.data/`) |
| `npm run db:push` | Apply `prisma/schema.prisma` to the database |
| `npm run db:seed` | Add the sample data; safe to run again |
| `npm run set-password -- someone@example.com` | Set a new password for an account, typed in the terminal |

## Environment variables

[`.env.example`](.env.example) explains each one. Never commit `.env`.

| Needed for | Variables |
| --- | --- |
| Every setup | `DATABASE_URL`, `SESSION_SECRET`, `APP_URL`, `PAYMENT_MODE`, `PLATFORM_FEE_PERCENT`, `STORAGE_MODE` |
| Supabase Storage | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` |
| Stripe | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_CONNECT_WEBHOOK_SECRET` |
| Razorpay | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` |
| Seeding a hosted database | `ADMIN_EMAIL`, `ADMIN_PASSWORD` |
| Optional | `LOCAL_STORAGE_DIR`, `TEST_DATABASE_URL` |

## Deploy

The [deployment guide](DEPLOYMENT_GUIDE.md) covers Vercel with Supabase. If a deployed site shows no products, open `/api/health` first: it says what is wrong with the database settings.

## Contribute

Bug reports, ideas and pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md), and see the [roadmap](ROADMAP.md) for small tasks that are ready to pick up.

## Licence

FileVerse is released under the [MIT Licence](LICENSE). Copyright (c) 2026 Mohammad Haseeb.
