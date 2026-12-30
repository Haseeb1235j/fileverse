# Deployment guide

How to run FileVerse on Vercel with Supabase for the database and file storage. Any hosted PostgreSQL works for the database.

Keep real secrets in Vercel's settings. Never put them in the repository, an issue or a chat.

## 1. Create the database

1. Create a project at [supabase.com](https://supabase.com).
2. Open **Connect** and copy two connection strings:
   - **Transaction pooler** (port 6543), for the running site. Add `?pgbouncer=true&connection_limit=1` to the end.
   - **Session pooler** (port 5432), for the setup commands in step 4.
3. If the password contains characters such as `@`, `#` or `/`, URL-encode them.

## 2. Create the storage buckets

In **Storage**, create these buckets:

| Bucket | Access | Holds |
| --- | --- | --- |
| `product-files` | **Private** | Paid files, sent only through links that expire after 60 seconds |
| `product-covers` | Public | Cover images |
| `product-previews` | Public | Previews shown before purchase |

`product-files` must be private. If it is public, anyone with a file's address can download it without paying.

## 3. Set the environment variables in Vercel

In **Settings → Environment Variables**, for Production:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | The transaction pooler string from step 1. It must not contain `localhost`. |
| `SESSION_SECRET` | A long random value. Generate one with the command below. |
| `APP_URL` | The site's address, for example `https://fileverse-alpha.vercel.app` |
| `PAYMENT_MODE` | `demo` until you have set up payments |
| `PLATFORM_FEE_PERCENT` | `15` |
| `STORAGE_MODE` | `supabase` |
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | The service role or secret key. It gives full access, so keep it on the server. |

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"
```

Vercel sets `NODE_ENV` itself. Changing `SESSION_SECRET` later signs everyone out.

## 4. Create the tables and add data

Run these once from your computer, in the project folder. Use the **session pooler** string (port 5432) here, because schema changes do not work through the transaction pooler.

Put the values in the terminal session instead of in a file. Windows PowerShell:

```powershell
$env:DATABASE_URL = "<session pooler string>"
$env:STORAGE_MODE = "supabase"
$env:SUPABASE_URL = "<project URL>"
$env:SUPABASE_SERVICE_ROLE_KEY = "<service role key>"
$env:ADMIN_EMAIL = "<your email>"
$env:ADMIN_PASSWORD = "<a new password of 12 or more characters>"

npm run db:push
npm run db:seed
```

On macOS or Linux, use `export NAME="value"` for each variable. Close the terminal when you are done.

- `db:push` changes the tables to match `prisma/schema.prisma`. If it warns about data loss, stop and make a backup first.
- `db:seed` adds the categories, five products marked `[Sample]`, and your admin account. It can be run again and deletes nothing.
- The sample buyer and seller have **public passwords** so that visitors can try the site. Do not seed a site that takes real payments.
- If the database is older than v0.1.0, look for accounts made by the old seed scripts. Their passwords were published, so delete those accounts or change the passwords. The seed warns you about `admin@fileverse.demo` but not about the others.

## 5. Deploy and check

Push to GitHub or choose **Redeploy** in Vercel. New variables only apply to new deployments. Then:

1. Open `/api/health`. `status` should be `ok`, and `storage.mode` should be `supabase`.
2. Open the marketplace. The products should appear.
3. Go through the [launch checklist](LAUNCH_CHECKLIST.md).

### The site shows no products

| `/api/health` says | What to do |
| --- | --- |
| `DATABASE_URL points at localhost` | Set the hosted connection string in Vercel and redeploy. |
| `DATABASE_URL is not set` | Add it for the Production environment and redeploy. |
| `could not be queried` | Check the password, that the Supabase project is not paused, and that step 4 was run. |
| `ok`, but there are no products | Run `npm run db:seed`, or approve pending products as an admin. |

## 6. Turn on payments (optional)

Start with test keys. The automated tests cover the Razorpay webhook but not Stripe, and neither has been tested here with a real account, so go through the whole checklist in test mode first.

### Stripe

1. Set `PAYMENT_MODE=stripe` and `STRIPE_SECRET_KEY`.
2. Enable **Connect**. Each seller must connect Stripe before their paid products can be bought.
3. Add a webhook for `/api/webhooks/stripe` with the events `checkout.session.completed` and `charge.refunded`. Put its signing secret in `STRIPE_WEBHOOK_SECRET`.
4. Add a Connect webhook for `/api/webhooks/stripe-connect` with the event `account.updated`. Put its signing secret in `STRIPE_CONNECT_WEBHOOK_SECRET`.
5. Pay with the test card `4242 4242 4242 4242`, any future date and any CVC.

### Razorpay

1. Set `PAYMENT_MODE=razorpay_test`, `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
2. Add a webhook for `/api/webhooks/razorpay` with the events `payment.captured` and `refund.processed`. Put its secret in `RAZORPAY_WEBHOOK_SECRET`.
3. For real payments, use live keys with `PAYMENT_MODE=razorpay_live`. Live keys are refused in any other mode.

In both cases, only a webhook with a valid signature creates the purchase. The browser cannot.

## 7. Backups and rollback

- **App:** choose an earlier deployment in Vercel and select **Instant Rollback**.
- **Database:** check which backups your plan includes. `pg_dump` with the session pooler string makes one yourself.
- **Files:** database backups do not include Supabase Storage. Copy the buckets separately.

## Known limits

- Password reset is off in production, because the site cannot send email.
- The sign-in rate limit is kept in memory, so each server instance counts separately.
- Uploaded files are not scanned for viruses.
- The database has no migration history yet.

The [roadmap](ROADMAP.md) covers what is planned.
