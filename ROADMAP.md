# Roadmap

Small improvements for the coming weeks. Each one fixes something real in the code today and should fit in a single commit. Tick the box in the same commit.

## Next

- [ ] **1. Remove placeholder marketing claims.** `LandingPage.tsx` has a testimonial ("50 sales in three weeks") and `AuthPage.tsx` says "Join thousands of creators". Replace them with things that are true, or delete them.
- [ ] **2. Add real screenshots to the README.** Save the marketplace, product page and seller dashboard in `docs/screenshots/`.
- [ ] **3. Remove unused packages.** Nothing in `src/` imports `next-auth`, `next-intl`, `z-ai-web-dev-sdk`, `@mdxeditor/editor`, `@tanstack/react-query`, `@tanstack/react-table`, `@dnd-kit/*` or several others. Uninstall them and check that the build passes.
- [ ] **4. Make `MAX_UPLOAD_MB` work.** The variable is read in `storageService.ts`, but every upload uses a fixed limit. Use it for cover images, and test the limit.
- [ ] **5. Let sellers remove a product's file.** Removing the paid file while editing a product is not saved. Send the removal from `ProductBuilderStudio.tsx` and handle it in `PATCH /api/products`.
- [ ] **6. Enforce the admin safe-mode switches.** The admin page can turn off checkout, uploads and downloads, but no route checks those settings. Check them in the matching routes, with a test for each.
- [ ] **7. Use one code path for demo purchases.** `POST /api/purchases` repeats what `finalizePurchase()` does. Call that function instead.
- [ ] **8. Save each purchase in one transaction.** `finalizePurchase()` writes the purchase, receipt, licence key and earning one by one, so a crash can leave half of them. Wrap the writes in `db.$transaction`.
- [ ] **9. Start using database migrations.** The project only uses `prisma db push`. Create a first migration from the current schema and describe the switch in the deployment guide.
- [ ] **10. Show real values on the setup status page.** `/api/setup-status` returns a fixed "demo" mode and a fixed readiness list. Read them from the same settings as `/api/health`.

## Later

These need more than one commit or a decision first.

- Password reset by emailed one-time link. It is off in production until then.
- A sign-in rate limit shared by all server instances. The current one is kept in memory, so each instance counts separately.
- Browser tests for the main buyer and seller journeys.
