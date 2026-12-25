-- Runtime system flags (hold mode).
-- Additive and idempotent: creates one new table and seeds one row. No ALTER, no DROP,
-- no locking of existing tables, so it is safe on a live database.
-- Applied by initDb()/runMigrations() on boot, or by hand:
--   psql "$DATABASE_URL" -f drizzle/migrations/0005_system_flags.sql
CREATE TABLE IF NOT EXISTS "system_flags" (
    "key" varchar(64) PRIMARY KEY NOT NULL,
    "enabled" boolean DEFAULT false NOT NULL,
    "reason" text,
    "updated_by" varchar(255),
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
INSERT INTO "system_flags" ("key", "enabled")
VALUES ('automation_hold', false)
ON CONFLICT ("key") DO NOTHING;
