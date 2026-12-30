# Launch checklist

Go through this after following the [deployment guide](DEPLOYMENT_GUIDE.md). The Stripe steps only apply with `PAYMENT_MODE=stripe`. In demo mode, "Buy" completes the purchase straight away.

## Setup

- [ ] `/api/health` returns `status: ok`
- [ ] `storage.mode` is `supabase` and `payments.mode` is what you expect
- [ ] The `product-files` bucket is private
- [ ] No account in the database uses a published demo password, except the sample buyer and seller on a demo site
- [ ] No secrets are in the repository

## Buyer

- [ ] The home page and marketplace load and show products
- [ ] Sign up, sign out and sign in work
- [ ] The Buy button is enabled after ticking the licence box
- [ ] Stripe: the test card `4242 4242 4242 4242` completes the payment
- [ ] The purchase appears in the library with a licence certificate
- [ ] The downloaded file opens and is the right file
- [ ] A refund request can be sent

## Seller

- [ ] A new seller can open a store
- [ ] A cover image and a paid file can be uploaded
- [ ] A draft can be saved and then submitted for review
- [ ] Editing an approved product sends it back to review
- [ ] Sales and earnings are correct after a purchase
- [ ] Stripe: onboarding completes and the status becomes active

## Admin

- [ ] A pending product can be approved and then appears in the marketplace
- [ ] Processing a refund blocks the buyer's download and reverses the seller's earning
- [ ] Buyers and sellers cannot open the admin page

## Payment webhooks

- [ ] Stripe: a refund made in the Stripe dashboard also marks the purchase as refunded
- [ ] Stripe: `account.updated` refreshes the seller's status
- [ ] Sending the same webhook twice does not create a second purchase

## Going live with real payments

- [ ] Everything above passes in test mode
- [ ] The database has no sample products or sample accounts
- [ ] Test keys and webhook secrets are replaced with live ones, and the site is redeployed
- [ ] One real purchase and refund worked

## Known limits

- Password reset is off in production until the site can send email.
- Uploaded files are not scanned for viruses.
- Refunds are always for the full amount.
- Affiliate commissions are recorded but not paid out automatically.
- Nobody can stop a buyer from copying a file after downloading it. Licence terms, download logs and reports are the protection.
