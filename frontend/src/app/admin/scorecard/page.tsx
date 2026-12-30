'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAdminAuth } from '../hooks/useAdminAuth';

/**
 * The scorecard is kept by hand. This tab is the whole of that keeping: write a
 * call down, close it at a price, and read the account as a ledger so the value
 * on the public page can always be explained. Prices are never typed for the
 * live side of a position; the API fills them from the market feed.
 */

interface CallRow {
    id: number;
    symbol: string;
    entryPrice: string;
    currentPrice: string | null;
    status: string;
    signalClassification: string | null;
    allocatedBudget: string;
    tp1: string | null;
    tp2: string | null;
    tp3: string | null;
    stopLoss: string | null;
    createdAt: string;
    exitPrice: string | null;
    exitedAt: string | null;
    exitReason: string | null;
    realizedPnl: string | null;
}

interface Summary {
    totalCapital: number;
    currentValue: number;
    totalPnl: number;
    totalPnlPercent: number;
    deployed: number;
    cashBalance: number;
    activeCoins: number;
    watchlistCoins: number;
}

interface ScorecardPayload {
    summary: Summary;
    active: CallRow[];
    watchlist: CallRow[];
    closed: CallRow[];
}

interface LedgerRow {
    id: number;
    coinId: number;
    symbol: string | null;
    type: string;
    price: string;
    amount: string | null;
    pnl: string | null;
    createdAt: string;
}

const EMPTY_FORM = {
    symbol: '',
    entryPrice: '',
    allocatedBudget: '',
    tp1: '',
    tp2: '',
    tp3: '',
    stopLoss: '',
    status: 'active',
    signalClassification: 'TACTICAL',
};

function usd(value: number | null | undefined, digits = 0): string {
    if (value === null || value === undefined || Number.isNaN(value)) return 'n/a';
    return value.toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
    });
}

function pct(value: number | null | undefined): string {
    if (value === null || value === undefined || Number.isNaN(value)) return 'n/a';
    const rounded = Math.abs(value) < 0.005 ? 0 : value;
    return `${rounded > 0 ? '+' : ''}${rounded.toFixed(2)}%`;
}

function when(value: string | null): string {
    if (!value) return 'n/a';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'n/a';
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function numOrNull(value: string): number | null {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : null;
}

export default function AdminScorecardPage() {
    const { fetchWithAuth } = useAdminAuth();
    const [data, setData] = useState<ScorecardPayload | null>(null);
    const [ledger, setLedger] = useState<LedgerRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [message, setMessage] = useState<string | null>(null);

    const [form, setForm] = useState({ ...EMPTY_FORM });
    const [saving, setSaving] = useState(false);

    const [closing, setClosing] = useState<CallRow | null>(null);
    const [closePrice, setClosePrice] = useState('');
    const [closeReason, setCloseReason] = useState('manual_close');

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [cardRes, ledgerRes] = await Promise.all([
                fetchWithAuth('/scorecard'),
                fetchWithAuth('/scorecard/transactions?limit=50'),
            ]);
            if (!cardRes.ok) throw new Error(`scorecard: ${cardRes.status}`);
            const card = (await cardRes.json()) as ScorecardPayload;
            setData(card);
            if (ledgerRes.ok) {
                const payload = (await ledgerRes.json()) as { transactions?: LedgerRow[] };
                setLedger(payload.transactions ?? []);
            } else {
                setLedger([]);
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to load the scorecard');
        } finally {
            setLoading(false);
        }
    }, [fetchWithAuth]);

    useEffect(() => {
        void load();
    }, [load]);

    const submitCall = async (event: React.FormEvent) => {
        event.preventDefault();
        setSaving(true);
        setError(null);
        setMessage(null);
        try {
            const body: Record<string, unknown> = {
                symbol: form.symbol.trim().toUpperCase(),
                entryPrice: numOrNull(form.entryPrice),
                status: form.status,
                signalClassification: form.signalClassification,
            };
            const budget = numOrNull(form.allocatedBudget);
            if (budget !== null) {
                body.allocatedBudget = budget;
                body.initialBudget = budget;
            }
            for (const key of ['tp1', 'tp2', 'tp3', 'stopLoss'] as const) {
                const value = numOrNull(form[key]);
                if (value !== null) body[key] = value;
            }

            const res = await fetchWithAuth('/admin/portfolio/coins', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            });
            const payload = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error((payload as { error?: string }).error || `save failed: ${res.status}`);
            setMessage(`${body.symbol as string} written down.`);
            setForm({ ...EMPTY_FORM });
            await load();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not save the call');
        } finally {
            setSaving(false);
        }
    };

    const submitClose = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!closing) return;
        setSaving(true);
        setError(null);
        setMessage(null);
        try {
            const price = numOrNull(closePrice);
            if (price === null || price <= 0) throw new Error('Exit price has to be a positive number');
            const res = await fetchWithAuth(`/admin/portfolio/coins/${closing.id}/close`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ closePrice: price, type: closeReason }),
            });
            const payload = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error((payload as { error?: string }).error || `close failed: ${res.status}`);
            setMessage(`${closing.symbol} closed at ${usd(price, 2)}.`);
            setClosing(null);
            setClosePrice('');
            await load();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not close the call');
        } finally {
            setSaving(false);
        }
    };

    const summary = data?.summary ?? null;
    const open = data?.active ?? [];
    const watch = data?.watchlist ?? [];
    const closed = data?.closed ?? [];

    return (
        <div className="p-6 space-y-8 text-white">
            <header>
                <h1 className="text-2xl font-bold">Scorecard</h1>
                <p className="text-sm text-gray-500 mt-1">
                    Written down by hand, closed at a price. The public page reads exactly these rows.
                </p>
            </header>

            {error && <div className="rounded border border-red-800 bg-red-950/40 px-4 py-3 text-sm text-red-300">{error}</div>}
            {message && <div className="rounded border border-emerald-800 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-300">{message}</div>}

            <section className="grid grid-cols-2 gap-3 md:grid-cols-5">
                {[
                    { label: 'Capital', value: usd(summary?.totalCapital) },
                    { label: 'Account value', value: usd(summary?.currentValue) },
                    { label: 'P&L', value: summary ? `${usd(summary.totalPnl)} (${pct(summary.totalPnlPercent)})` : 'n/a' },
                    { label: 'Deployed', value: usd(summary?.deployed) },
                    { label: 'Cash', value: usd(summary?.cashBalance) },
                ].map((stat) => (
                    <div key={stat.label} className="rounded border border-[#2a2a2a] bg-[#0A0A0A] p-4">
                        <p className="text-[10px] uppercase tracking-[0.15em] text-gray-500">{stat.label}</p>
                        <p className="mt-1 font-mono text-lg">{stat.value}</p>
                    </div>
                ))}
            </section>

            <section className="rounded border border-[#2a2a2a] bg-[#0A0A0A] p-5">
                <h2 className="text-sm font-semibold uppercase tracking-[0.15em] text-gray-400">Write a call down</h2>
                <form onSubmit={submitCall} className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
                    <label className="text-xs text-gray-400">
                        Asset
                        <input
                            required
                            value={form.symbol}
                            onChange={(e) => setForm({ ...form, symbol: e.target.value })}
                            placeholder="BTC"
                            className="mt-1 w-full rounded border border-[#333] bg-black px-2 py-1.5 font-mono text-sm text-white"
                        />
                    </label>
                    <label className="text-xs text-gray-400">
                        Entry price
                        <input
                            required
                            inputMode="decimal"
                            value={form.entryPrice}
                            onChange={(e) => setForm({ ...form, entryPrice: e.target.value })}
                            className="mt-1 w-full rounded border border-[#333] bg-black px-2 py-1.5 font-mono text-sm text-white"
                        />
                    </label>
                    <label className="text-xs text-gray-400">
                        Size committed
                        <input
                            inputMode="decimal"
                            value={form.allocatedBudget}
                            onChange={(e) => setForm({ ...form, allocatedBudget: e.target.value })}
                            className="mt-1 w-full rounded border border-[#333] bg-black px-2 py-1.5 font-mono text-sm text-white"
                        />
                    </label>
                    <label className="text-xs text-gray-400">
                        Status
                        <select
                            value={form.status}
                            onChange={(e) => setForm({ ...form, status: e.target.value })}
                            className="mt-1 w-full rounded border border-[#333] bg-black px-2 py-1.5 text-sm text-white"
                        >
                            <option value="active">Open call</option>
                            <option value="watchlist">On watch</option>
                        </select>
                    </label>
                    <label className="text-xs text-gray-400">
                        Target 1
                        <input
                            inputMode="decimal"
                            value={form.tp1}
                            onChange={(e) => setForm({ ...form, tp1: e.target.value })}
                            className="mt-1 w-full rounded border border-[#333] bg-black px-2 py-1.5 font-mono text-sm text-white"
                        />
                    </label>
                    <label className="text-xs text-gray-400">
                        Target 2
                        <input
                            inputMode="decimal"
                            value={form.tp2}
                            onChange={(e) => setForm({ ...form, tp2: e.target.value })}
                            className="mt-1 w-full rounded border border-[#333] bg-black px-2 py-1.5 font-mono text-sm text-white"
                        />
                    </label>
                    <label className="text-xs text-gray-400">
                        Target 3
                        <input
                            inputMode="decimal"
                            value={form.tp3}
                            onChange={(e) => setForm({ ...form, tp3: e.target.value })}
                            className="mt-1 w-full rounded border border-[#333] bg-black px-2 py-1.5 font-mono text-sm text-white"
                        />
                    </label>
                    <label className="text-xs text-gray-400">
                        Stop
                        <input
                            inputMode="decimal"
                            value={form.stopLoss}
                            onChange={(e) => setForm({ ...form, stopLoss: e.target.value })}
                            className="mt-1 w-full rounded border border-[#333] bg-black px-2 py-1.5 font-mono text-sm text-white"
                        />
                    </label>
                    <div className="col-span-2 md:col-span-4">
                        <button
                            type="submit"
                            disabled={saving}
                            className="rounded bg-emerald-600 px-4 py-2 text-sm font-medium text-black disabled:opacity-50"
                        >
                            {saving ? 'Saving…' : 'Add to the scorecard'}
                        </button>
                    </div>
                </form>
            </section>

            <section>
                <h2 className="text-sm font-semibold uppercase tracking-[0.15em] text-gray-400">Open calls</h2>
                {loading ? (
                    <p className="mt-3 text-sm text-gray-500">Loading…</p>
                ) : open.length === 0 ? (
                    <p className="mt-3 text-sm text-gray-500">No open calls. Nothing is committed.</p>
                ) : (
                    <div className="mt-3 overflow-x-auto">
                        <table className="w-full min-w-[880px] text-left text-sm">
                            <thead className="text-[10px] uppercase tracking-[0.12em] text-gray-500">
                                <tr className="border-b border-[#2a2a2a]">
                                    <th className="py-2 pr-3 font-normal">Asset</th>
                                    <th className="py-2 pr-3 font-normal">Called</th>
                                    <th className="py-2 pr-3 font-normal">Entry</th>
                                    <th className="py-2 pr-3 font-normal">Now (feed)</th>
                                    <th className="py-2 pr-3 font-normal">Targets</th>
                                    <th className="py-2 pr-3 font-normal">Stop</th>
                                    <th className="py-2 pr-3 font-normal">Committed</th>
                                    <th className="py-2 font-normal">Close</th>
                                </tr>
                            </thead>
                            <tbody>
                                {open.map((call) => (
                                    <tr key={call.id} className="border-b border-[#1a1a1a]">
                                        <td className="py-2 pr-3 font-mono">{call.symbol}</td>
                                        <td className="py-2 pr-3 font-mono text-gray-400">{when(call.createdAt)}</td>
                                        <td className="py-2 pr-3 font-mono">{call.entryPrice}</td>
                                        <td className="py-2 pr-3 font-mono text-gray-300">{call.currentPrice ?? 'n/a'}</td>
                                        <td className="py-2 pr-3 font-mono text-gray-400">
                                            {[call.tp1, call.tp2, call.tp3].filter(Boolean).join(' / ') || 'n/a'}
                                        </td>
                                        <td className="py-2 pr-3 font-mono text-gray-400">{call.stopLoss ?? 'n/a'}</td>
                                        <td className="py-2 pr-3 font-mono">{usd(Number.parseFloat(call.allocatedBudget))}</td>
                                        <td className="py-2">
                                            <button
                                                onClick={() => {
                                                    setClosing(call);
                                                    setClosePrice('');
                                                    setCloseReason('manual_close');
                                                }}
                                                className="rounded border border-[#333] px-2 py-1 text-xs hover:border-[#555]"
                                            >
                                                Close at price
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {closing && (
                    <form onSubmit={submitClose} className="mt-4 rounded border border-[#333] bg-[#0A0A0A] p-4">
                        <p className="text-sm">
                            Close <span className="font-mono text-emerald-400">{closing.symbol}</span> at
                        </p>
                        <div className="mt-3 flex flex-wrap items-end gap-3">
                            <label className="text-xs text-gray-400">
                                Exit price
                                <input
                                    required
                                    inputMode="decimal"
                                    value={closePrice}
                                    onChange={(e) => setClosePrice(e.target.value)}
                                    className="mt-1 w-36 rounded border border-[#333] bg-black px-2 py-1.5 font-mono text-sm text-white"
                                />
                            </label>
                            <label className="text-xs text-gray-400">
                                Why
                                <select
                                    value={closeReason}
                                    onChange={(e) => setCloseReason(e.target.value)}
                                    className="mt-1 rounded border border-[#333] bg-black px-2 py-1.5 text-sm text-white"
                                >
                                    <option value="manual_close">Manual close</option>
                                    <option value="tp3_hit">Third target</option>
                                    <option value="sl_hit">Stop hit</option>
                                </select>
                            </label>
                            <button
                                type="submit"
                                disabled={saving}
                                className="rounded bg-emerald-600 px-3 py-2 text-sm font-medium text-black disabled:opacity-50"
                            >
                                {saving ? 'Closing…' : 'Close the call'}
                            </button>
                            <button type="button" onClick={() => setClosing(null)} className="px-2 py-2 text-sm text-gray-400">
                                Cancel
                            </button>
                        </div>
                        <p className="mt-2 text-xs text-gray-500">
                            The result is fixed here, on this price. Later market moves do not change it.
                        </p>
                    </form>
                )}
            </section>

            <section>
                <h2 className="text-sm font-semibold uppercase tracking-[0.15em] text-gray-400">Closed calls</h2>
                {closed.length === 0 ? (
                    <p className="mt-3 text-sm text-gray-500">Nothing closed yet.</p>
                ) : (
                    <div className="mt-3 overflow-x-auto">
                        <table className="w-full min-w-[720px] text-left text-sm">
                            <thead className="text-[10px] uppercase tracking-[0.12em] text-gray-500">
                                <tr className="border-b border-[#2a2a2a]">
                                    <th className="py-2 pr-3 font-normal">Asset</th>
                                    <th className="py-2 pr-3 font-normal">Entry</th>
                                    <th className="py-2 pr-3 font-normal">Exit</th>
                                    <th className="py-2 pr-3 font-normal">Closed</th>
                                    <th className="py-2 pr-3 font-normal">Why</th>
                                    <th className="py-2 font-normal">Realized</th>
                                </tr>
                            </thead>
                            <tbody>
                                {closed.map((call) => (
                                    <tr key={call.id} className="border-b border-[#1a1a1a]">
                                        <td className="py-2 pr-3 font-mono">{call.symbol}</td>
                                        <td className="py-2 pr-3 font-mono text-gray-400">{call.entryPrice}</td>
                                        <td className="py-2 pr-3 font-mono">{call.exitPrice ?? 'n/a'}</td>
                                        <td className="py-2 pr-3 font-mono text-gray-400">{when(call.exitedAt)}</td>
                                        <td className="py-2 pr-3 text-xs uppercase tracking-[0.1em] text-gray-500">
                                            {call.exitReason ? call.exitReason.replace(/_/g, ' ') : 'n/a'}
                                        </td>
                                        <td className="py-2 font-mono">{usd(Number.parseFloat(call.realizedPnl ?? '0'), 2)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            <section>
                <h2 className="text-sm font-semibold uppercase tracking-[0.15em] text-gray-400">On watch</h2>
                {watch.length === 0 ? (
                    <p className="mt-3 text-sm text-gray-500">Nothing on watch.</p>
                ) : (
                    <ul className="mt-3 space-y-1 text-sm">
                        {watch.map((call) => (
                            <li key={call.id} className="flex items-center justify-between border-b border-[#1a1a1a] py-2">
                                <span className="font-mono">{call.symbol}</span>
                                <span className="font-mono text-gray-400">
                                    entry {call.entryPrice} · now {call.currentPrice ?? 'n/a'}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <section>
                <h2 className="text-sm font-semibold uppercase tracking-[0.15em] text-gray-400">Cash ledger</h2>
                <p className="mt-1 text-xs text-gray-500">
                    Every entry and exit written against the account, newest first. This is what makes the value on the public page
                    explainable.
                </p>
                {ledger.length === 0 ? (
                    <p className="mt-3 text-sm text-gray-500">No entries yet. The account is untouched.</p>
                ) : (
                    <div className="mt-3 overflow-x-auto">
                        <table className="w-full min-w-[640px] text-left text-sm">
                            <thead className="text-[10px] uppercase tracking-[0.12em] text-gray-500">
                                <tr className="border-b border-[#2a2a2a]">
                                    <th className="py-2 pr-3 font-normal">Date</th>
                                    <th className="py-2 pr-3 font-normal">Asset</th>
                                    <th className="py-2 pr-3 font-normal">Type</th>
                                    <th className="py-2 pr-3 font-normal">Price</th>
                                    <th className="py-2 pr-3 font-normal">Amount</th>
                                    <th className="py-2 font-normal">P&L</th>
                                </tr>
                            </thead>
                            <tbody>
                                {ledger.map((row) => (
                                    <tr key={row.id} className="border-b border-[#1a1a1a]">
                                        <td className="py-2 pr-3 font-mono text-gray-400">{when(row.createdAt)}</td>
                                        <td className="py-2 pr-3 font-mono">{row.symbol ?? 'n/a'}</td>
                                        <td className="py-2 pr-3 text-xs uppercase tracking-[0.1em] text-gray-500">
                                            {row.type.replace(/_/g, ' ')}
                                        </td>
                                        <td className="py-2 pr-3 font-mono text-gray-300">{row.price}</td>
                                        <td className="py-2 pr-3 font-mono text-gray-300">{row.amount ?? 'n/a'}</td>
                                        <td className="py-2 font-mono text-gray-300">{row.pnl ?? 'n/a'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </div>
    );
}
