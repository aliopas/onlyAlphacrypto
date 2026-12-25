import cron from 'node-cron';
import { logger } from '../utils/logger';

/**
 * The single enforcement point for hold mode.
 *
 * Every cron module schedules through `cron.schedule`. `installCronHoldGate` wraps that function
 * once, before any cron is registered, so all 32 modules are covered — including the ones that do
 * not use guardCron. Schedules are still registered while hold is on; the flag is checked per
 * tick, which is what lets a flip take effect without a restart.
 *
 * The matrix, as agreed:
 *   stops   — content generation, signals, airdrops
 *   keeps   — price/OHLCV data, portfolio snapshots, housekeeping, health checks
 */

/** Crons that keep running while automation is held. Everything else is skipped. */
export const ALWAYS_ON_CRONS: ReadonlySet<string> = new Set([
    'OhlcvSnapshot',      // candle/price data, prices must keep updating
    'PortfolioSnapshot',  // daily portfolio snapshot
    'PortfolioMonitor',   // P/L, stop loss, TP1/TP2 hits, position additions — his call
    'BufferCleanup',      // housekeeping
    'Monitoring',         // health checks
]);

export function isCronExemptFromHold(name: string): boolean {
    return ALWAYS_ON_CRONS.has(name);
}

type CronTask = (...args: unknown[]) => unknown;
type ScheduleFn = (expression: string, task: CronTask, options?: unknown) => unknown;

/**
 * Wrap one scheduled task so it checks the hold flag on every tick.
 * `isHeld` is injected so the gate can be tested without a database.
 */
export function wrapCronTaskForHold(
    name: string,
    task: CronTask,
    isHeld: () => Promise<boolean>,
    onSkip: (name: string) => void = defaultSkipLog
): CronTask {
    return async (...args: unknown[]) => {
        if (!isCronExemptFromHold(name)) {
            let held = false;
            try {
                held = await isHeld();
            } catch (error) {
                // A failed flag read must not silently kill every cron.
                logger.warn(
                    '[HoldMode] Hold check failed for %s, running the tick: %s',
                    name,
                    error instanceof Error ? error.message : String(error)
                );
            }
            if (held) {
                onSkip(name);
                return undefined;
            }
        }
        return task(...args);
    };
}

function defaultSkipLog(name: string): void {
    logger.info('[HoldMode] %s skipped — automation hold is on.', name);
}

let gateInstalled = false;
/** Name of the registration currently being started, so the gate can apply the matrix. */
let currentCronName = 'unknown';

export function setCurrentCronName(name: string): void {
    currentCronName = name;
}

/**
 * Patch node-cron's `schedule` once. With esModuleInterop the import used by the cron modules
 * resolves to the module's `default` export, so that is the object that has to be patched; the
 * namespace object is patched too, in case a module ever imports it that way.
 */
export function installCronHoldGate(isHeld: () => Promise<boolean>): void {
    if (gateInstalled) return;

    const namespace = cron as unknown as { schedule: ScheduleFn; default?: { schedule: ScheduleFn } };
    const targets: Array<{ schedule: ScheduleFn }> = [namespace];
    if (namespace.default && namespace.default !== namespace) targets.push(namespace.default);

    for (const target of targets) {
        const original = target.schedule.bind(target);
        const gated: ScheduleFn = (expression, task, options) =>
            original(
                expression,
                wrapCronTaskForHold(currentCronName, task, isHeld),
                options
            );
        target.schedule = gated;
    }

    gateInstalled = true;
    logger.info('[HoldMode] Cron hold gate installed.');
}

/** Test helper: forget the patch so a test can install its own gate. */
export function resetCronHoldGateForTests(): void {
    gateInstalled = false;
    currentCronName = 'unknown';
}
