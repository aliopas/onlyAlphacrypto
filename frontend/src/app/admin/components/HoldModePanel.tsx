'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAdminAuth } from '../hooks/useAdminAuth';

interface HoldState {
    held: boolean;
    reason: string | null;
    updatedBy: string | null;
    updatedAt: string | null;
}

interface HoldResponse {
    hold: HoldState;
    alwaysOnCrons: string[];
    note?: string;
}

/** Human labels for the cron names the endpoint reports as always-on. */
const CRON_LABELS: Record<string, string> = {
    OhlcvSnapshot: 'Price and candle data (OHLCV)',
    PortfolioSnapshot: 'Daily portfolio snapshots',
    PortfolioMonitor: 'PortfolioMonitor — P/L, stop loss, TP1/TP2 hits, position additions',
    BufferCleanup: 'Buffer housekeeping',
    Monitoring: 'Health checks',
};

const WHAT_STOPS = 'Content generation, signals, airdrops, news ingest and Telegram all stop.';

export function HoldModePanel() {
    const { fetchWithAuth } = useAdminAuth();

    const [hold, setHold] = useState<HoldState | null>(null);
    const [alwaysOn, setAlwaysOn] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [message, setMessage] = useState<string | null>(null);

    const [confirming, setConfirming] = useState(false);
    const [pendingHeld, setPendingHeld] = useState<boolean | null>(null);
    const [reason, setReason] = useState('');
    const [saving, setSaving] = useState(false);

    const fetchHold = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await fetchWithAuth('/admin/hold');
            if (!response.ok) {
                const data = await response.json().catch(() => ({} as { error?: string }));
                throw new Error(data.error || `Failed to read hold state (HTTP ${response.status})`);
            }
            const data = (await response.json()) as HoldResponse;
            setHold(data.hold);
            setAlwaysOn(data.alwaysOnCrons ?? []);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to read hold state');
        } finally {
            setLoading(false);
        }
    }, [fetchWithAuth]);

    useEffect(() => {
        void fetchHold();
    }, [fetchHold]);

    const startConfirm = (next: boolean) => {
        setPendingHeld(next);
        setConfirming(true);
        setMessage(null);
        setError(null);
        if (!next) setReason('');
    };

    const cancelConfirm = () => {
        setConfirming(false);
        setPendingHeld(null);
        setReason('');
    };

    const applyHold = async () => {
        if (pendingHeld === null) return;
        if (pendingHeld && !reason.trim()) {
            setError('Give a short reason before turning hold on.');
            return;
        }
        setSaving(true);
        setError(null);
        setMessage(null);
        try {
            const response = await fetchWithAuth('/admin/hold', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    held: pendingHeld,
                    reason: reason.trim() || undefined,
                }),
            });
            if (!response.ok) {
                // Show what the server actually said; a fixed string hides the reason.
                const data = await response.json().catch(() => ({} as { error?: string }));
                throw new Error(data.error || `Failed to change hold (HTTP ${response.status})`);
            }
            const data = (await response.json()) as { hold: HoldState };
            setHold(data.hold);
            setMessage(
                data.hold.held
                    ? 'Automation hold is ON. Crons will skip their next tick.'
                    : 'Automation hold is OFF. Crons resume on their next tick, no restart needed.'
            );
            setConfirming(false);
            setPendingHeld(null);
            setReason('');
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to change hold');
        } finally {
            setSaving(false);
        }
    };

    const held = hold?.held === true;
    const statusColour = held ? 'text-red-400 border-red-900/60 bg-red-900/10' : 'text-green-400 border-green-900/60 bg-green-900/10';

    return (
        <div className="mb-8">
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-semibold">Automation Hold</h2>
                <button
                    onClick={() => void fetchHold()}
                    disabled={loading}
                    className="px-3 py-1 bg-[#1a1a1a] text-gray-300 rounded hover:bg-[#2a2a2a] text-sm"
                >
                    {loading ? 'Refreshing...' : 'Refresh'}
                </button>
            </div>

            <div className="bg-[#0A0A0A] border border-[#333] p-4 rounded">
                <div className={`flex flex-wrap items-center justify-between gap-3 border rounded px-4 py-3 ${statusColour}`}>
                    <div>
                        <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-gray-500">Automation</p>
                        <p className="text-2xl font-bold">{held ? 'HELD' : 'RUNNING'}</p>
                        {hold?.updatedAt && (
                            <p className="text-xs text-gray-400 mt-1">
                                Last changed {new Date(hold.updatedAt).toLocaleString()} by {hold.updatedBy ?? 'unknown'}
                            </p>
                        )}
                        {held && hold?.reason && (
                            <p className="text-xs text-gray-300 mt-1">Reason: {hold.reason}</p>
                        )}
                    </div>
                    <button
                        onClick={() => startConfirm(!held)}
                        disabled={loading || saving || hold === null}
                        className={`px-4 py-2 rounded text-white text-sm disabled:opacity-50 ${
                            held ? 'bg-green-700 hover:bg-green-600' : 'bg-red-700 hover:bg-red-600'
                        }`}
                    >
                        {held ? 'Resume automation' : 'Hold automation'}
                    </button>
                </div>

                {message && (
                    <div className="mt-3 p-3 bg-blue-900/20 border border-blue-900/50 rounded text-blue-300 text-sm">{message}</div>
                )}
                {error && (
                    <div className="mt-3 p-3 bg-red-900/20 border border-red-900/50 rounded text-red-300 text-sm">{error}</div>
                )}

                {confirming && pendingHeld !== null && (
                    <div className="mt-3 border border-[#333] bg-[#0D0D0D] rounded p-4">
                        <p className="text-sm text-gray-200 font-semibold mb-2">
                            {pendingHeld ? 'Hold all automation?' : 'Resume all automation?'}
                        </p>
                        <p className="text-sm text-gray-400 mb-3">
                            {pendingHeld
                                ? `${WHAT_STOPS} These keep running: ${alwaysOn.map((c) => CRON_LABELS[c] ?? c).join('; ') || 'price data, portfolio snapshots, PortfolioMonitor, housekeeping, health checks'}.`
                                : 'Schedules are already registered, so they pick up on their next tick. No restart and no deploy.'}
                        </p>
                        {pendingHeld && (
                            <div className="mb-3">
                                <label className="block text-sm text-gray-400 mb-1">Reason (required)</label>
                                <input
                                    type="text"
                                    value={reason}
                                    onChange={(e) => setReason(e.target.value)}
                                    placeholder="e.g. rework, manual content only"
                                    className="w-full border border-[#333] bg-[#0D0D0D] p-2 rounded text-white placeholder-gray-600"
                                />
                            </div>
                        )}
                        <div className="flex gap-2">
                            <button
                                onClick={() => void applyHold()}
                                disabled={saving}
                                className={`px-4 py-2 rounded text-white text-sm disabled:opacity-50 ${
                                    pendingHeld ? 'bg-red-700 hover:bg-red-600' : 'bg-green-700 hover:bg-green-600'
                                }`}
                            >
                                {saving ? 'Applying...' : pendingHeld ? 'Yes, hold automation' : 'Yes, resume automation'}
                            </button>
                            <button
                                onClick={cancelConfirm}
                                disabled={saving}
                                className="px-4 py-2 rounded bg-gray-700 text-white text-sm hover:bg-gray-600 disabled:opacity-50"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                )}

                <div className="mt-4">
                    <h3 className="text-sm font-semibold mb-2">Keeps running while held</h3>
                    {alwaysOn.length === 0 ? (
                        <p className="text-gray-500 text-sm">Nothing reported by the server.</p>
                    ) : (
                        <ul className="space-y-1">
                            {alwaysOn.map((cron) => (
                                <li key={cron} className="flex justify-between text-sm">
                                    <span className="text-gray-300">{CRON_LABELS[cron] ?? cron}</span>
                                    <span className="font-mono text-[11px] text-gray-600">{cron}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                    <p className="text-xs text-gray-500 mt-2">{WHAT_STOPS}</p>
                </div>
            </div>
        </div>
    );
}
