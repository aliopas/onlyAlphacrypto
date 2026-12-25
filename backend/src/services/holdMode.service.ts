import { eq } from 'drizzle-orm';
import { db } from '../config/db';
import { systemFlags } from '../models/systemFlag.model';
import { logger } from '../utils/logger';

/**
 * Hold mode: one runtime switch that stops automation without a redeploy.
 *
 * The switch lives in `system_flags` so a flip survives restarts and is auditable, and it is
 * read through a short in-process cache so a cron tick does not hit the database every time and
 * a flip still takes effect within a few seconds. Every instance picks the change up on its own;
 * the only lag is the cache TTL.
 */
export const AUTOMATION_HOLD_KEY = 'automation_hold';

/** How long a read is trusted before the database is asked again. */
const CACHE_TTL_MS = 5_000;

export interface HoldState {
    held: boolean;
    reason: string | null;
    updatedBy: string | null;
    updatedAt: string | null;
}

const NOT_HELD: HoldState = { held: false, reason: null, updatedBy: null, updatedAt: null };

let cache: { state: HoldState; expiresAt: number } | null = null;
let loggedReadFailure = false;

export function clearHoldCache(): void {
    cache = null;
}

export async function getHoldState(force = false): Promise<HoldState> {
    const now = Date.now();
    if (!force && cache && cache.expiresAt > now) return cache.state;

    try {
        const [row] = await db
            .select()
            .from(systemFlags)
            .where(eq(systemFlags.key, AUTOMATION_HOLD_KEY))
            .limit(1);

        const state: HoldState = row
            ? {
                held: row.enabled === true,
                reason: row.reason ?? null,
                updatedBy: row.updatedBy ?? null,
                updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : null,
            }
            : NOT_HELD;

        cache = { state, expiresAt: now + CACHE_TTL_MS };
        loggedReadFailure = false;
        return state;
    } catch (error) {
        // Fail open. If the row cannot be read (table not created yet, database blip) the site
        // keeps its automation running rather than going silently dead. Cached briefly so a
        // broken database is not hammered once per tick.
        if (!loggedReadFailure) {
            logger.error(
                '[HoldMode] Could not read automation_hold, assuming NOT held: %s',
                error instanceof Error ? error.message : String(error)
            );
            loggedReadFailure = true;
        }
        cache = { state: NOT_HELD, expiresAt: now + CACHE_TTL_MS };
        return NOT_HELD;
    }
}

export async function isAutomationHeld(): Promise<boolean> {
    return (await getHoldState()).held;
}

export async function setHoldState(input: {
    held: boolean;
    updatedBy: string;
    reason?: string | null;
}): Promise<HoldState> {
    const updatedAt = new Date();
    const reason = input.reason ?? null;

    await db
        .insert(systemFlags)
        .values({
            key: AUTOMATION_HOLD_KEY,
            enabled: input.held,
            reason,
            updatedBy: input.updatedBy,
            updatedAt,
        })
        .onConflictDoUpdate({
            target: systemFlags.key,
            set: {
                enabled: input.held,
                reason,
                updatedBy: input.updatedBy,
                updatedAt,
            },
        });

    const state: HoldState = {
        held: input.held,
        reason,
        updatedBy: input.updatedBy,
        updatedAt: updatedAt.toISOString(),
    };
    cache = { state, expiresAt: Date.now() + CACHE_TTL_MS };
    return state;
}
