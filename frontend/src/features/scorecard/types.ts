/**
 * The scorecard is hand-kept: a call is written down when it is published, and
 * a position is opened by hand in the admin. Nothing here is generated, so an
 * empty list means nothing has been written down yet — not that the page broke.
 */
export interface ScorecardSummary {
    totalBudget: number;
    totalCapital: number;
    deployed: number;
    positionsValue: number;
    currentValue: number;
    totalPnl: number;
    totalPnlPercent: number;
    activeCoins: number;
    watchlistCoins: number;
    cashBalance: number;
}

export interface ScorecardCall {
    id: number;
    symbol: string;
    entryPrice: string;
    currentPrice: string | null;
    priceMovementAtEntry: string | null;
    status: string;
    signalClassification: string | null;
    allocatedBudget: string;
    tp1: string | null;
    tp2: string | null;
    tp3: string | null;
    stopLoss: string | null;
    qualityScore: number | null;
    createdAt: string;
    updatedAt: string;
    direction?: string | null;
    exitPrice?: string | null;
    exitedAt?: string | null;
    exitReason?: string | null;
    realizedPnl?: string | null;
}

export interface ScorecardData {
    summary: ScorecardSummary;
    active: ScorecardCall[];
    watchlist: ScorecardCall[];
    /** Closed calls, newest exit first. Their result is fixed at the exit price. */
    closed: ScorecardCall[];
}
