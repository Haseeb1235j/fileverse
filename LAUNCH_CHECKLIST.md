# FileVerse — Production Launch Checklist

## ⚠️ Important Warnings
- **Never paste real secrets into chat or source code.** Use Vercel environment variables only.
- **Use Stripe test mode first.** Use `sk_test_...` keys and test card `4242 4242 4242 4242`.
- **Only switch to live keys (`sk_live_...`) after ALL test flows pass.**

---

## Pre-Deployment (Complete in This Order)

### Step 1: Create PostgreSQL Database
- [ ] Create PostgreSQL database on Supabase, Neon, or Railway
- [ ] Copy connection string (`postgresql://...`)

### Step 2: Create Supabase Storage Buckets
- [ ] Create bucket `product-covers` (Public)
- [ ] Create bucket `product-previews` (Public)
- [ ] Create bucket `product-files` (Private — NO public read)
- [ ] Create bucket `avatars` (Public)
- [ ] Create bucket `store-assets` (Public)

### Step 3: Create Stripe Keys and Webhook Endpoints
- [ ] Create Stripe account → https://dashboard.stripe.com
- [ ] Get API keys: `STRIPE_SECRET_KEY` (`sk_test_...`), `STRIPE_PUBLISHABLE_KEY` (`pk_test_...`)
- [ ] Create checkout webhook endpoint:
  - URL: `https://yourdomain.com/api/webhooks/stripe`
  - Events: `checkout.session.completed`, `charge.refunded`
  - Copy: `STRIPE_WEBHOOK_SECRET` (`whsec_...`)
- [ ] Create Connect webhook endpoint (recommended):
  - URL: `https://yourdomain.com/api/webhooks/stripe-connect`
  - Events: `account.updated`
  - Copy: `STRIPE_CONNECT_WEBHOOK_SECRET` (`whsec_...`)
- [ ] Enable Connect in Stripe Dashboard → Settings → Connect

### Step 4: Add ALL Environment Variables in Vercel
Set ALL of these in Vercel → Project → Settings → Environment Variables:

| Variable | Value | Notes |
|----------|-------|-------|
| `DATABASE_URL` | `postgresql://...` | From Supabase/Neon |
| `SESSION_SECRET` | Random 64+ char string | `openssl rand -base64 48` |
| `APP_URL` | `https://yourdomain.com` | Your production URL |
| `NODE_ENV` | `production` | |
| `PAYMENT_MODE` | `stripe` | Or `demo` for testing |
| `PLATFORM_FEE_PERCENT` | `15` | Platform fee percentage |
| `STRIPE_SECRET_KEY` | `sk_test_...` | SERVER ONLY — test mode first |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` | From checkout webhook |
| `STRIPE_CONNECT_WEBHOOK_SECRET` | `whsec_...` | From Connect webhook |
| `STRIPE_PUBLISHABLE_KEY` | `pk_test_...` | Public key |
| `STORAGE_MODE` | `supabase` | Or `local` for testing |
| `SUPABASE_URL` | `https://xxxxx.supabase.co` | If STORAGE_MODE=supabase |
| `SUPABASE_ANON_KEY` | `eyJhbGci...` | Public key |
| `SUPABASE_SERVICE_ROLE_KEY` | `eyJhbGci...` | SERVER ONLY |
| `MAX_UPLOAD_MB` | `5` | Max cover image upload |

### Step 5: Run Prisma Schema Push + Generate
- [ ] `DATABASE_URL="postgresql://..." npx prisma db push`
- [ ] `DATABASE_URL="postgresql://..." npx prisma generate`

### Step 6: Seed Production Database
- [ ] `DATABASE_URL="postgresql://..." bun run scripts/seed-prod.ts` (admin + seller only)
- [ ] OR: `DATABASE_URL="postgresql://..." SEED_DEMO_DATA=true bun run scripts/seed-prod.ts` (includes demo products)
- [ ] **Change admin password immediately after first login**

### Step 7: Deploy
- [ ] `vercel --prod` (build runs `prisma generate && next build` automatically)

### Step 8: Verify /api/health
- [ ] `curl https://yourdomain.com/api/health` → `status: ok`
- [ ] Verify `payments.mode` = `stripe` (not `demo`)
- [ ] Verify `storage.mode` = `supabase` (not `local`)
- [ ] Verify `database.connected` = `true`

### Step 9: Run Launch Smoke Test (below)

---

## Public Launch Smoke Test Checklist

Run AFTER deployment with `PAYMENT_MODE=stripe` and `STORAGE_MODE=supabase`:

### Buyer Flow
1. [ ] Open home page → loads
2. [ ] Sign up as new buyer → account created
3. [ ] Sign in → redirected to buyer dashboard
4. [ ] Browse marketplace → products visible
5. [ ] Open product details → cover image, description, tabs load
6. [ ] Check license agreement checkbox → Buy button enables
7. [ ] Click Buy → redirected to Stripe Checkout
8. [ ] Pay with test card `4242 4242 4242 4242` → payment succeeds
9. [ ] Redirected to checkout success page → polls for purchase
10. [ ] Purchase appears in buyer library
11. [ ] Open license certificate → shows product, seller, license key, restrictions
12. [ ] Download product → download works, DownloadLog created
13. [ ] Request refund → refund request created

### Seller Flow
14. [ ] Sign up as new seller → onboarding form opens
15. [ ] Fill store details → seller dashboard opens
16. [ ] Connect Stripe → redirected to Stripe Express onboarding
17. [ ] Complete Stripe onboarding → return to seller dashboard
18. [ ] Refresh Stripe Status → status = active
19. [ ] Create product in Product Builder Studio
20. [ ] Upload cover image → stored in Supabase
21. [ ] Upload paid file → stored in private bucket
22. [ ] Save draft → status = draft
23. [ ] Submit for review → status = pending
24. [ ] Check seller earnings → updated correctly

### Admin Flow
25. [ ] Sign in as admin
26. [ ] Open moderation → pending product visible
27. [ ] Approve product → status = approved
28. [ ] Product appears in marketplace
29. [ ] Open refund requests → buyer's refund visible
30. [ ] Process refund → Stripe refund called, purchase reversed
31. [ ] Buyer download blocked after refund
32. [ ] Seller earnings reversed

### Connect Webhook
33. [ ] Stripe sends `account.updated` → seller status auto-syncs
34. [ ] Seller dashboard shows updated status without manual refresh

### Refund Webhook
35. [ ] Process refund via Stripe Dashboard directly
36. [ ] `charge.refunded` webhook received → purchase auto-refunded in DB
37. [ ] No duplicate entries from webhook retries

---

## Switching to Live Mode

Only after ALL test flows pass:
1. [ ] Replace `sk_test_...` with `sk_live_...` in Vercel env vars
2. [ ] Replace `pk_test_...` with `pk_live_...` in Vercel env vars
3. [ ] Update Stripe webhook endpoints if URL changes
4. [ ] Redeploy: `vercel --prod`
5. [ ] Test one real purchase with a real card

---

## Known Limitations

1. **No email sending** — Password reset is inline (not emailed). Add Resend/SendGrid for production.
2. **No rate limiting** — Add Upstash Redis for brute-force protection on auth endpoints.
3. **No virus scanning** — Files are not scanned for malware. Can be added with ClamAV.
4. **No partial refunds** — Admin refunds are full refunds only.
5. **No automated affiliate payouts** — Affiliate commissions are tracked but not auto-paid.
6. **Cannot prevent copying after download** — License terms, secure downloads, logs, and reporting are the protection system. No marketplace can fully control files after download.

---

## Rollback Plan

- **Vercel**: Instant rollback via Vercel dashboard → Deployments → "Instant Rollback"
- **Database**: Restore from Supabase/Neon backup or `pg_restore` from dump
- **Stripe**: Disable webhook endpoints in Stripe Dashboard to stop purchase creation
