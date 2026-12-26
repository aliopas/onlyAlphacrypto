'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAdminAuth } from '../hooks/useAdminAuth';

interface Trade {
    id: number;
    symbol: string;
    direction: 'LONG' | 'SHORT';
    status: string;
    entryPrice: number;
    averageEntryPrice: number;
    currentPrice: number;
    allocatedBudget: number;
    remainingSizeFrac: number;
    tp1: number | null;
    tp2: number | null;
    tp3: number | null;
    stopLoss: number | null;
    supportLevel: number | null;
    unrealizedPnl: number;
    unrealizedPnlPercent: number;
    openedAt: string | null;
    priceAsOf: string | null;
}

interface Summary {
    openCount: number;
    watchlistCount: number;
    openBudget: number;
    unrealizedPnl: number;
    unrealizedPnlPercent: number;
}

const money = (value: number): string =>
    value.toLocaleString(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });

const price = (value: number | null): string => {
    if (value === null || value === undefined) return '-';
    return value < 1 ? value.toFixed(6) : value.toFixed(2);
};

const pnlClass = (value: number): string => (value > 0 ? 'text-emerald-400' : value < 0 ? 'text-red-400' : 'text-gray-400');

const age = (openedAt: string | null): string => {
    if (!openedAt) return '-';
    const days = Math.floor((Date.now() - new Date(openedAt).getTime()) / 86400000);
    if (days < 1) return 'today';
    return days === 1 ? '1 day' : `${days} days`;
};

export default function TradesPage() {
    const { fetchWithAuth } = useAdminAuth();
    const [trades, setTrades] = useState<Trade[]>([]);
    const [summary, setSummary] = useState<Summary | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [message, setMessage] = useState<string | null>(null);

    const [addingTo, setAddingTo] = useState<Trade | null>(null);
    const [addPrice, setAddPrice] = useState('');
    const [addBudget, setAddBudget] = useState('');
    const [addLoading, setAddLoading] = useState(false);

    const [editingTargets, setEditingTargets] = useState<Trade | null>(null);
    const [targetForm, setTargetForm] = useState({ tp1: '', tp2: '', tp3: '', stopLoss: '', supportLevel: '' });
    const [targetsLoading, setTargetsLoading] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await fetchWithAuth('/admin/trades');
            if (!response.ok) throw new Error(`Failed to load trades (${response.status})`);
            const data = await response.json();
            setTrades(data.trades ?? []);
            setSummary(data.summary ?? null);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to load trades');
        } finally {
            setLoading(false);
        }
    }, [fetchWithAuth]);

    useEffect(() => {
        load();
        // Prices come from the portfolio monitor; 30 seconds is enough to watch a position
        // move without hammering the API.
        const timer = setInterval(load, 30000);
        return () => clearInterval(timer);
    }, [load]);

    const openAdd = (trade: Trade) => {
        setAddingTo(trade);
        setEditingTargets(null);
        setAddPrice(trade.currentPrice ? String(trade.currentPrice) : '');
        setAddBudget('');
        setMessage(null);
    };

    const submitAdd = async () => {
        if (!addingTo) return;
        setAddLoading(true);
        setMessage(null);
        try {
            const response = await fetchWithAuth(`/admin/trades/${addingTo.id}/add`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ price: addPrice, budget: addBudget }),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Failed to add to position');
            setMessage(
                `Added ${money(Number(addBudget))} of ${addingTo.symbol} at ${price(Number(addPrice))}. `
                + `Average entry is now ${price(data.trade.averageEntryPrice)}.`
            );
            setAddingTo(null);
            await load();
        } catch (err) {
            setMessage(err instanceof Error ? err.message : 'Failed to add to position');
        } finally {
            setAddLoading(false);
        }
    };

    const openTargets = (trade: Trade) => {
        setEditingTargets(trade);
        setAddingTo(null);
        setTargetForm({
            tp1: trade.tp1 === null ? '' : String(trade.tp1),
            tp2: trade.tp2 === null ? '' : String(trade.tp2),
            tp3: trade.tp3 === null ? '' : String(trade.tp3),
            stopLoss: trade.stopLoss === null ? '' : String(trade.stopLoss),
            supportLevel: trade.supportLevel === null ? '' : String(trade.supportLevel),
        });
        setMessage(null);
    };

    const submitTargets = async () => {
        if (!editingTargets) return;
        setTargetsLoading(true);
        setMessage(null);
        const payload: Record<string, number | null> = {};
        for (const [key, raw] of Object.entries(targetForm)) {
            payload[key] = raw.trim() === '' ? null : Number(raw);
        }
        try {
            const response = await fetchWithAuth(`/admin/trades/${editingTargets.id}/targets`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Failed to update levels');
            setMessage(`Levels updated for ${editingTargets.symbol}.`);
            setEditingTargets(null);
            await load();
        } catch (err) {
            setMessage(err instanceof Error ? err.message : 'Failed to update levels');
        } finally {
            setTargetsLoading(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-white">Trades</h1>
                    <p className="text-sm text-gray-500 mt-1">
                        Open positions with unrealised P&amp;L, add to a position, and edit the levels a trade was planned against.
                        Refreshes every 30 seconds.
                    </p>
                </div>
                <button
                    onClick={load}
                    className="px-3 py-2 text-sm rounded bg-[#1a1a1a] border border-[#333] text-gray-300 hover:text-white"
                >
                    Refresh
                </button>
            </div>

            {summary && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="p-4 bg-[#0A0A0A] border border-[#333] rounded">
                        <div className="text-xs text-gray-500 uppercase tracking-wide">Open positions</div>
                        <div className="text-xl text-white mt-1">{summary.openCount}</div>
                    </div>
                    <div className="p-4 bg-[#0A0A0A] border border-[#333] rounded">
                        <div className="text-xs text-gray-500 uppercase tracking-wide">Watchlist</div>
                        <div className="text-xl text-white mt-1">{summary.watchlistCount}</div>
                    </div>
                    <div className="p-4 bg-[#0A0A0A] border border-[#333] rounded">
                        <div className="text-xs text-gray-500 uppercase tracking-wide">Open budget</div>
                        <div className="text-xl text-white mt-1">{money(summary.openBudget)}</div>
                    </div>
                    <div className="p-4 bg-[#0A0A0A] border border-[#333] rounded">
                        <div className="text-xs text-gray-500 uppercase tracking-wide">Unrealised P&amp;L</div>
                        <div className={`text-xl mt-1 ${pnlClass(summary.unrealizedPnl)}`}>
                            {money(summary.unrealizedPnl)} ({summary.unrealizedPnlPercent}%)
                        </div>
                    </div>
                </div>
            )}

            {message && (
                <div className="p-3 text-sm rounded bg-[#0A0A0A] border border-[#333] text-gray-300">{message}</div>
            )}
            {error && (
                <div className="p-3 text-sm rounded bg-red-950/40 border border-red-900 text-red-300">{error}</div>
            )}

            <div className="overflow-x-auto border border-[#333] rounded bg-[#0A0A0A]">
                <table className="w-full text-sm">
                    <thead className="text-xs uppercase tracking-wide text-gray-500 border-b border-[#333]">
                        <tr>
                            <th className="text-left p-3">Symbol</th>
                            <th className="text-left p-3">Side</th>
                            <th className="text-right p-3">Avg entry</th>
                            <th className="text-right p-3">Now</th>
                            <th className="text-right p-3">Budget</th>
                            <th className="text-right p-3">TP1 / TP2 / TP3</th>
                            <th className="text-right p-3">SL</th>
                            <th className="text-right p-3">Support</th>
                            <th className="text-right p-3">P&amp;L</th>
                            <th className="text-right p-3">Age</th>
                            <th className="text-right p-3">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading && trades.length === 0 && (
                            <tr><td colSpan={11} className="p-6 text-center text-gray-500">Loading trades...</td></tr>
                        )}
                        {!loading && trades.length === 0 && (
                            <tr><td colSpan={11} className="p-6 text-center text-gray-500">No open positions.</td></tr>
                        )}
                        {trades.map((trade) => (
                            <tr key={trade.id} className="border-b border-[#1a1a1a] last:border-0">
                                <td className="p-3 text-white font-medium">
                                    {trade.symbol}
                                    {trade.status === 'watchlist' && (
                                        <span className="ml-2 text-[10px] uppercase text-gray-500">watchlist</span>
                                    )}
                                </td>
                                <td className="p-3 text-gray-400">{trade.direction}</td>
                                <td className="p-3 text-right text-gray-300">{price(trade.averageEntryPrice)}</td>
                                <td className="p-3 text-right text-gray-300">{price(trade.currentPrice)}</td>
                                <td className="p-3 text-right text-gray-300">{money(trade.allocatedBudget)}</td>
                                <td className="p-3 text-right text-gray-400">
                                    {price(trade.tp1)} / {price(trade.tp2)} / {price(trade.tp3)}
                                </td>
                                <td className="p-3 text-right text-red-300">{price(trade.stopLoss)}</td>
                                <td className="p-3 text-right text-gray-400">{price(trade.supportLevel)}</td>
                                <td className={`p-3 text-right ${pnlClass(trade.unrealizedPnl)}`}>
                                    {money(trade.unrealizedPnl)} ({trade.unrealizedPnlPercent}%)
                                </td>
                                <td className="p-3 text-right text-gray-500">{age(trade.openedAt)}</td>
                                <td className="p-3 text-right whitespace-nowrap">
                                    <button
                                        onClick={() => openAdd(trade)}
                                        className="text-xs px-2 py-1 mr-2 rounded border border-[#333] text-gray-300 hover:text-white"
                                    >
                                        Add
                                    </button>
                                    <button
                                        onClick={() => openTargets(trade)}
                                        className="text-xs px-2 py-1 rounded border border-[#333] text-gray-300 hover:text-white"
                                    >
                                        Levels
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {addingTo && (
                <div className="p-4 bg-[#0A0A0A] border border-[#333] rounded space-y-3">
                    <h2 className="text-white font-medium">Add to {addingTo.symbol}</h2>
                    <p className="text-xs text-gray-500">
                        The new average entry is total money over total units, and the fill is recorded as a DCA transaction.
                    </p>
                    <div className="flex flex-wrap gap-3 items-end">
                        <label className="text-xs text-gray-400">
                            <span className="block mb-1">Fill price</span>
                            <input
                                value={addPrice}
                                onChange={(e) => setAddPrice(e.target.value)}
                                className="w-40 bg-black border border-[#333] rounded px-2 py-1 text-white"
                            />
                        </label>
                        <label className="text-xs text-gray-400">
                            <span className="block mb-1">Budget (USD)</span>
                            <input
                                value={addBudget}
                                onChange={(e) => setAddBudget(e.target.value)}
                                className="w-40 bg-black border border-[#333] rounded px-2 py-1 text-white"
                            />
                        </label>
                        <button
                            onClick={submitAdd}
                            disabled={addLoading || !addPrice || !addBudget}
                            className="px-3 py-2 text-sm rounded bg-blue-600 text-white disabled:bg-[#222] disabled:text-gray-500"
                        >
                            {addLoading ? 'Adding...' : 'Add to position'}
                        </button>
                        <button onClick={() => setAddingTo(null)} className="px-3 py-2 text-sm text-gray-400">
                            Cancel
                        </button>
                    </div>
                </div>
            )}

            {editingTargets && (
                <div className="p-4 bg-[#0A0A0A] border border-[#333] rounded space-y-3">
                    <h2 className="text-white font-medium">Levels for {editingTargets.symbol}</h2>
                    <p className="text-xs text-gray-500">Leave a field empty to clear that level.</p>
                    <div className="flex flex-wrap gap-3 items-end">
                        {([
                            ['tp1', 'TP1'],
                            ['tp2', 'TP2'],
                            ['tp3', 'TP3'],
                            ['stopLoss', 'Stop loss'],
                            ['supportLevel', 'Support'],
                        ] as const).map(([key, label]) => (
                            <label key={key} className="text-xs text-gray-400">
                                <span className="block mb-1">{label}</span>
                                <input
                                    value={targetForm[key]}
                                    onChange={(e) => setTargetForm({ ...targetForm, [key]: e.target.value })}
                                    className="w-28 bg-black border border-[#333] rounded px-2 py-1 text-white"
                                />
                            </label>
                        ))}
                        <button
                            onClick={submitTargets}
                            disabled={targetsLoading}
                            className="px-3 py-2 text-sm rounded bg-blue-600 text-white disabled:bg-[#222] disabled:text-gray-500"
                        >
                            {targetsLoading ? 'Saving...' : 'Save levels'}
                        </button>
                        <button onClick={() => setEditingTargets(null)} className="px-3 py-2 text-sm text-gray-400">
                            Cancel
                        </button>
                    </div>
                </div>
            )}

            <p className="text-xs text-gray-600">
                Closing a position still lives on the Portfolio tab. P&amp;L uses the last price the portfolio monitor
                stored for the coin, so it is as fresh as that job.
            </p>
        </div>
    );
}
