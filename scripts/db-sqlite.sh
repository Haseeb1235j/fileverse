#!/bin/bash
# FileVerse — Switch Prisma schema to SQLite for local dev
# Usage: bun run db:sqlite
# This temporarily changes the provider to "sqlite", runs db:push, then restores "postgresql".

set -e

SCHEMA="prisma/schema.prisma"
BACKUP="prisma/schema.prisma.bak"

echo "[FileVerse] Switching to SQLite for local dev..."

# Backup the production schema
cp "$SCHEMA" "$BACKUP"

# Replace "postgresql" with "sqlite" (both quoted)
sed -i 's/provider = "postgresql"/provider = "sqlite"/' "$SCHEMA"

# Run db:push with SQLite
echo "[FileVerse] Running prisma db push (SQLite)..."
npx prisma db push --schema "$SCHEMA" 2>&1
npx prisma generate --schema "$SCHEMA" 2>&1

# Restore the production schema
cp "$BACKUP" "$SCHEMA"
rm "$BACKUP"

echo "[FileVerse] Done! Schema restored to postgresql for production."
echo "[FileVerse] Your local SQLite DB is ready. Dev server can use it."
echo ""
echo "To seed: bun run scripts/seed.ts"
echo "To start: bun run dev"
