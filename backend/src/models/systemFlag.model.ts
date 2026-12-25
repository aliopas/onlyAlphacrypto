import { pgTable, varchar, boolean, text, timestamp } from 'drizzle-orm/pg-core';

/**
 * Small key/value table for operational switches that must be flippable at runtime,
 * without a redeploy and without an env change. The first row is `automation_hold`,
 * the switch that stops content generation, signals and airdrops while the site keeps
 * serving manual content.
 */
export const systemFlags = pgTable('system_flags', {
    key: varchar('key', { length: 64 }).primaryKey(),
    enabled: boolean('enabled').notNull().default(false),
    reason: text('reason'),
    updatedBy: varchar('updated_by', { length: 255 }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type SystemFlag = typeof systemFlags.$inferSelect;
