-- Trades tab: the support level a trade was planned against.
-- Additive and idempotent. Nullable, no default, so no table rewrite and no long lock.
-- Safe on a live database. Applied by initDb()/runMigrations() on the next boot, or by hand:
--   psql "$DATABASE_URL" -f drizzle/migrations/0007_trade_support_level.sql
ALTER TABLE "portfolio_coins" ADD COLUMN IF NOT EXISTS "support_level" numeric(20, 8);
