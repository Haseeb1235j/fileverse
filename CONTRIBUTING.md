# Contributing to FileVerse

Thank you for helping. Small, focused changes are the easiest to review and merge.

## Report a bug or suggest a feature

Open an [issue](https://github.com/Haseeb1235j/fileverse/issues/new/choose) and pick a template. Please search the existing issues first.

**Found a security problem?** Do not open a public issue with the details. Open one that only asks for a private way to get in touch.

## Make a change

1. For anything larger than a small fix, open an issue first so we can agree on the approach. The [roadmap](ROADMAP.md) lists small tasks that are ready to pick up.
2. Fork the repository and follow [Run it locally](README.md#run-it-locally).
3. Create a branch: `git checkout -b fix-short-description`.
4. Make the change. Add or update a test when behaviour changes.
5. Run the same checks as CI:

   ```bash
   npm run lint
   npm run typecheck
   npm test
   npm run build
   ```

6. Add a line under "Unreleased" in [CHANGELOG.md](CHANGELOG.md) if users will notice the change.
7. Open a pull request that says what changed, why, and how you checked it. Include a screenshot for visual changes.

## Tests

Tests live in `tests/` and call the real API route handlers on a real PostgreSQL database. `npm test` starts a temporary one, which can take a minute. To reuse the server from `npm run db:start`, set `TEST_DATABASE_URL`. Each run uses its own schema there, so your development data is not touched.

```bash
# macOS and Linux
TEST_DATABASE_URL="postgresql://postgres:postgres@localhost:5433/fileverse" npm test
```

```powershell
# Windows PowerShell
$env:TEST_DATABASE_URL = "postgresql://postgres:postgres@localhost:5433/fileverse"
npm test
```

## Where things are

| Folder | Contents |
| --- | --- |
| `src/app/api/` | API routes |
| `src/components/fileverse/` | Pages and components |
| `src/lib/` | Shared logic: auth, storage, payments, database |
| `prisma/` | Database schema and sample data |
| `tests/` | Tests |

## Ground rules

- Never commit `.env`, API keys or real customer data.
- Keep one topic per commit, with a message that says what changed.
- Label sample data as sample data. Do not add made-up ratings, sales or testimonials.
- Check permissions on the server. Hiding a button is not protection.
- Be respectful in issues and reviews.

By contributing, you agree that your work is released under the [MIT Licence](LICENSE).
