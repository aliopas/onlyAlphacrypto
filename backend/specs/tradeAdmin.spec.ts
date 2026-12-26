import { toTradeWithPnl, weightedAverageEntry } from '../src/services/tradeAdmin.service';
import type { portfolioCoins } from '../src/models/scorecard.model';

type CoinRow = typeof portfolioCoins.$inferSelect;

function coin(overrides: Partial<CoinRow>): CoinRow {
    return {
        id: 1,
        symbol: 'TEST',
        entryPrice: '100.00000000',
        currentPrice: '100.00000000',
        priceMovementAtEntry: null,
        status: 'active',
        signalClassification: 'TACTICAL',
        cexListings: null,
        allocatedBudget: '1000.00',
        tp1: null,
        tp2: null,
        tp3: null,
        stopLoss: null,
        supportLevel: null,
        qualityScore: 0,
        projectProfile: null,
        technicalAnalysis: null,
        telegramPostId: null,
        createdAt: new Date('2026-12-01T00:00:00Z'),
        updatedAt: new Date('2026-12-02T00:00:00Z'),
        direction: 'LONG',
        postedEntryPrice: null,
        averageEntryPrice: '100.00000000',
        initialBudget: null,
        dcaBudget: '0',
        remainingSizeFrac: '1',
        dcaFilled: false,
        tp1Hit: false,
        tp2Hit: false,
        tp3Hit: false,
        realizedPnl: '0',
        exitPrice: null,
        exitedAt: null,
        exitReason: null,
        ...overrides,
    } as CoinRow;
}

describe('unrealised P&L', () => {
    it('is money over units for a long position', () => {
        const trade = toTradeWithPnl(coin({ currentPrice: '110.00000000' }));

        expect(trade.unrealizedPnl).toBe(100);
        expect(trade.unrealizedPnlPercent).toBe(10);
    });

    it('inverts the move for a short position', () => {
        const trade = toTradeWithPnl(coin({ direction: 'SHORT', currentPrice: '90.00000000' }));

        expect(trade.unrealizedPnl).toBe(100);
        expect(trade.unrealizedPnlPercent).toBe(10);
    });

    it('only counts the part of the position still open', () => {
        // Half the position is closed, so $500 is at risk and it is up 20% on that.
        const trade = toTradeWithPnl(
            coin({ remainingSizeFrac: '0.5000', currentPrice: '120.00000000' })
        );

        expect(trade.unrealizedPnl).toBe(100);
        expect(trade.unrealizedPnlPercent).toBe(20);
    });

    it('rounds to the cent without float drift', () => {
        const trade = toTradeWithPnl(
            coin({
                entryPrice: '3.33000000',
                averageEntryPrice: '3.33000000',
                currentPrice: '3.34000000',
                allocatedBudget: '10.00',
            })
        );

        expect(trade.unrealizedPnl).toBe(0.03);
    });

    it('falls back to the entry price when there is no stored price yet', () => {
        const trade = toTradeWithPnl(coin({ currentPrice: null }));

        expect(trade.currentPrice).toBe(100);
        expect(trade.unrealizedPnl).toBe(0);
    });
});

describe('weightedAverageEntry', () => {
    it('weights by units, not by money', () => {
        // $200 at 100 buys 2 units; $100 at 120 buys 0.8333. $300 over 2.8333 units is 105.88.
        expect(weightedAverageEntry(100, 200, 120, 100)).toBeCloseTo(105.882, 3);
    });

    it('is unchanged when the fill is at the same price', () => {
        expect(weightedAverageEntry(50, 500, 50, 500)).toBeCloseTo(50, 8);
    });

    it('treats an empty position as the new fill', () => {
        expect(weightedAverageEntry(0, 0, 42, 100)).toBeCloseTo(42, 8);
    });
});
