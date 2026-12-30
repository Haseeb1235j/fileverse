# Changelog

Notable changes to FileVerse. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- `npm run set-password -- <email>`, which sets a new password for an account from the terminal.

### Changed

- The sample logins on the sign-in page appear only in local development, not on a deployed site.
- The menu's "Sample Store" link is now "Featured Store" and opens the active store with the most approved products. It was broken on sites without the sample data.

## [0.1.0] - 2026-12-30

The first versioned release. `package.json` said 1.0.0 before this, but no version was ever released, and 0.1.0 describes the project's stage better.

### Added

- MIT licence.
- `npm run db:start`, a local PostgreSQL that needs no Docker or separate install.
- `npm run db:seed`, which adds five labelled sample products with real, downloadable files.
- Tests for accounts and roles, product upload, purchases, downloads and the sample data.
- GitHub Actions checks on every push and pull request.
- `/api/stats`, which counts the homepage figures from the database.
- Contributing guide, roadmap and issue templates.

### Changed

- The marketplace and homepage now say when data cannot be loaded, instead of looking empty.
- `/api/health` names common mistakes in `DATABASE_URL`.
- In local storage mode, paid files are saved to disk and buyers download the real file.
- Listings that a seller edits after approval go back to review.

### Fixed

- "Buy now" was disabled in demo mode unless the seller had connected Stripe.
- Free products could not be claimed once real payments were turned on.
- Products could not be saved on a new database until its categories had been loaded.

### Security

- Password reset is off in production. It let anyone set a new password for any account by knowing its email address. It will return with emailed links.
- The app no longer falls back to a published session secret in production.
- Sellers can no longer approve or feature their own products.
- Paid products can no longer be claimed without payment when Stripe or Razorpay is active.
- Sellers can no longer attach a file that another seller uploaded.
- Private file paths, Stripe account ids and sellers' account emails are no longer in public API responses.

### Removed

- The old seed scripts and the seed API routes, which included logins with published passwords.
- The SQLite helper script. FileVerse uses PostgreSQL everywhere.

[Unreleased]: https://github.com/Haseeb1235j/fileverse/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/Haseeb1235j/fileverse/releases/tag/v0.1.0
