-- Manual market-context editions: title, slug, cover image.
-- Additive and idempotent. Nullable columns with no default, so no table rewrite and no
-- lock on existing rows. Safe on a live database.
-- Applied by initDb()/runMigrations() on boot, or by hand:
--   psql "$DATABASE_URL" -f drizzle/migrations/0006_manual_editions.sql
ALTER TABLE "market_context_snapshots" ADD COLUMN IF NOT EXISTS "title" text;
--> statement-breakpoint
ALTER TABLE "market_context_snapshots" ADD COLUMN IF NOT EXISTS "slug" varchar(120);
--> statement-breakpoint
ALTER TABLE "market_context_snapshots" ADD COLUMN IF NOT EXISTS "cover_image_url" text;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "market_context_snapshots_slug_unique"
    ON "market_context_snapshots" ("slug")
    WHERE "slug" IS NOT NULL;
