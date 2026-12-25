/**
 * Hold-mode verification, runnable without a database:
 *
 *   npx ts-node scripts/verify-hold-mode.ts
 *
 * Proves three things the design depends on:
 *   1. A held flag skips a normal cron tick and does not skip an always-on one.
 *   2. Flipping the flag off lets the SAME registered task run again, with no restart.
 *   3. The admin route is wired and sits behind admin auth (unauthenticated -> 404).
 */
import cron from 'node-cron';
import express from 'express';
import { installCronHoldGate, resetCronHoldGateForTests, setCurrentCronName, isCronExemptFromHold } from '../src/crons/holdGate';

let held = true;
const runs: Record<string, number> = { AiWorkflow: 0, OhlcvSnapshot: 0 };
const failures: string[] = [];

function check(label: string, ok: boolean, detail = ''): void {
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ` — ${detail}` : ''}`);
    if (!ok) failures.push(label);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main(): Promise<void> {
    // ── Policy ────────────────────────────────────────────────────────────────
    check('OhlcvSnapshot keeps running while held', isCronExemptFromHold('OhlcvSnapshot'));
    check('PortfolioSnapshot keeps running while held', isCronExemptFromHold('PortfolioSnapshot'));
    check('PortfolioMonitor keeps running while held (P/L, SL, TP tracking)', isCronExemptFromHold('PortfolioMonitor'));
    check('BufferCleanup keeps running while held', isCronExemptFromHold('BufferCleanup'));
    check('Monitoring keeps running while held', isCronExemptFromHold('Monitoring'));
    check('AiWorkflow is stopped while held', !isCronExemptFromHold('AiWorkflow'));
    check('AirdropHunter is stopped while held', !isCronExemptFromHold('AirdropHunter'));
    check('TpslMonitor is stopped while held', !isCronExemptFromHold('TpslMonitor'));
    check('TelegramMonitor is stopped while held', !isCronExemptFromHold('TelegramMonitor'));
    check('TelegramPortfolioScraper is stopped while held', !isCronExemptFromHold('TelegramPortfolioScraper'));

    // ── Gate ──────────────────────────────────────────────────────────────────
    installCronHoldGate(async () => held);

    setCurrentCronName('AiWorkflow');
    cron.schedule('*/1 * * * * *', () => { runs.AiWorkflow++; });

    setCurrentCronName('OhlcvSnapshot');
    cron.schedule('*/1 * * * * *', () => { runs.OhlcvSnapshot++; });

    await sleep(2500);
    check('held: AiWorkflow tick skipped', runs.AiWorkflow === 0, `ran ${runs.AiWorkflow}`);
    check('held: OhlcvSnapshot tick still runs', runs.OhlcvSnapshot > 0, `ran ${runs.OhlcvSnapshot}`);

    // Flip the flag. No restart, no re-registration.
    held = false;
    const before = runs.AiWorkflow;
    await sleep(2500);
    check('released: AiWorkflow tick runs again without a restart', runs.AiWorkflow > before, `ran ${runs.AiWorkflow - before} more`);

    cron.getTasks().forEach((task) => task.stop());

    // ── Route wiring and auth ─────────────────────────────────────────────────
    resetCronHoldGateForTests();
    const { default: adminRoutes } = await import('../src/routes/admin.routes');
    const app = express();
    app.use(express.json());
    app.use('/api/admin', adminRoutes);

    const server = app.listen(0);
    const port = (server.address() as { port: number }).port;
    const res = await fetch(`http://127.0.0.1:${port}/api/admin/hold`);
    check('GET /admin/hold without a session is refused (404)', res.status === 404, `status ${res.status}`);
    const res2 = await fetch(`http://127.0.0.1:${port}/api/admin/hold`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ held: true }) });
    check('PATCH /admin/hold without a session is refused (404)', res2.status === 404, `status ${res2.status}`);
    server.close();

    console.log(failures.length === 0 ? '\nALL CHECKS PASSED' : `\n${failures.length} CHECK(S) FAILED`);
    process.exit(failures.length === 0 ? 0 : 1);
}

main().catch((error) => {
    console.error('verification crashed:', error);
    process.exit(1);
});
