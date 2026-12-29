'use client';

import { useEffect, useState } from 'react';
import { apiClient } from '@/features/shared/api/client';

export type LivePriceCandle = { time: number; open: number; high: number; low: number; close: number };

export type LivePriceState = {
    price: number | null;
    changePct: number | null;
    candles: LivePriceCandle[];
    source: 'binance' | 'dex' | 'none';
    ready: boolean;
    failed: boolean;
};

const EMPTY: LivePriceState = {
    price: null,
    changePct: null,
    candles: [],
    source: 'none',
    ready: false,
    failed: false,
};

const STREAM_BASE = 'wss://stream.binance.com:9443/stream?streams=';

function changeFromCandles(candles: LivePriceCandle[], price: number | null): number | null {
    if (price == null || candles.length < 2) return null;
    // 24 one-hour candles back, the same window Binance's own 24h change uses.
    const past = candles[Math.max(0, candles.length - 25)]?.close;
    if (!past) return null;
    return ((price - past) / past) * 100;
}

/**
 * The single live price for one coin: one REST seed plus one websocket.
 * Every price the page prints for that coin reads from this one instance.
 */
export function useLivePrice(coin: string): LivePriceState {
    const [state, setState] = useState<LivePriceState>(EMPTY);

    useEffect(() => {
        let cancelled = false;
        let socket: WebSocket | null = null;
        const symbol = coin.toUpperCase();
        setState(EMPTY);

        const openStream = () => {
            try {
                const pair = `${symbol.toLowerCase()}usdt`;
                socket = new WebSocket(`${STREAM_BASE}${pair}@ticker/${pair}@kline_1h`);
                socket.onmessage = (event) => {
                    if (cancelled) return;
                    try {
                        const payload = JSON.parse(event.data as string) as { data?: Record<string, unknown> };
                        const data = payload.data ?? {};
                        if (data.e === '24hrTicker') {
                            const next = Number.parseFloat(String(data.c));
                            const pct = Number.parseFloat(String(data.P));
                            if (Number.isFinite(next) && next > 0) {
                                setState((prev) => ({
                                    ...prev,
                                    price: next,
                                    changePct: Number.isFinite(pct) ? pct : prev.changePct,
                                }));
                            }
                        } else if (data.e === 'kline') {
                            const k = data.k as { t: number; o: string; h: string; l: string; c: string } | undefined;
                            if (!k) return;
                            const bar: LivePriceCandle = {
                                time: Math.floor(k.t / 1000),
                                open: Number.parseFloat(k.o),
                                high: Number.parseFloat(k.h),
                                low: Number.parseFloat(k.l),
                                close: Number.parseFloat(k.c),
                            };
                            setState((prev) => {
                                const candles = prev.candles.slice();
                                const last = candles[candles.length - 1];
                                if (last && last.time === bar.time) candles[candles.length - 1] = bar;
                                else candles.push(bar);
                                return {
                                    ...prev,
                                    candles,
                                    price: Number.isFinite(bar.close) && bar.close > 0 ? bar.close : prev.price,
                                    changePct: changeFromCandles(candles, bar.close) ?? prev.changePct,
                                };
                            });
                        }
                    } catch {
                        /* a malformed frame is not worth a broken page */
                    }
                };
                socket.onerror = () => {
                    /* the REST seed is already on screen; a dropped socket only stops updates */
                };
            } catch {
                /* websocket unavailable (blocked or offline): keep the seeded price */
            }
        };

        (async () => {
            try {
                const { data } = await apiClient.get<{
                    source?: string;
                    candles?: LivePriceCandle[];
                    price?: string;
                }>(`/chart/klines/${symbol}`);
                if (cancelled) return;
                const candles = Array.isArray(data?.candles) ? data.candles : [];
                const lastClose = candles.length > 0 ? candles[candles.length - 1].close : null;
                const parsed = Number.parseFloat(String(data?.price ?? ''));
                const price = Number.isFinite(parsed) && parsed > 0 ? parsed : lastClose;
                const source = data?.source === 'binance' || data?.source === 'dex' ? data.source : 'none';
                setState({
                    price,
                    changePct: changeFromCandles(candles, price),
                    candles,
                    source,
                    ready: true,
                    failed: false,
                });
                if (source === 'binance') openStream();
            } catch {
                if (cancelled) return;
                setState({ ...EMPTY, ready: true, failed: true });
            }
        })();

        return () => {
            cancelled = true;
            if (socket) socket.close();
        };
    }, [coin]);

    return state;
}
