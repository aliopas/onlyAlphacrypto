'use client';

import { createContext, useContext } from 'react';
import { useLivePrice, LivePriceState } from '../../hooks/useLivePrice';

const PriceContext = createContext<LivePriceState | null>(null);

/**
 * One price feed per page. The chart header, the price line on the chart and
 * the figure inside the article all read this context, so they cannot drift.
 */
export function TerminalPriceProvider({ coin, children }: { coin: string; children: React.ReactNode }) {
    const state = useLivePrice(coin);
    return <PriceContext.Provider value={state}>{children}</PriceContext.Provider>;
}

export function useTerminalPrice(): LivePriceState {
    const value = useContext(PriceContext);
    if (!value) {
        return { price: null, changePct: null, candles: [], source: 'none', ready: false, failed: false };
    }
    return value;
}
