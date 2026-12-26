import { eq, ne, isNull, or } from 'drizzle-orm';
import { db } from '../config/db';
import { portfolioCoins, portfolioTransactions } from '../models/scorecard.model';

/**
 * The trades side of the model portfolio: open positions with an unrealised P&L, adding to
 * a position, and editing the levels a trade was planned against.
 *
 * Every money column in this schema is `numeric` and arrives as a string, so all arithmetic
 * here is done in integer cents and only converted back for the response. That is the one
 * place where a float rounding bug costs trust.
 */

const CENTS_PER_UNIT = 100;

function toNumber(value: string | number | null | undefined): number | null {
    if (value === null || value === undefined || value === '') return null;
    const parsed = typeof value === 'number' ? value : Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : null;
}

function toCents(value: number): number {
    return Math.round(value * CENTS_PER_UNIT);
}

function fromCents(cents: number): number {
    return cents / CENTS_PER_UNIT;
}

function round(value: number, places: number): number {
    const factor = 10 ** places;
    return Math.round(value * factor) / factor;
}

export interface TradeWithPnl {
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

type PortfolioCoinRow = typeof portfolioCoins.$inferSelect;

export function toTradeWithPnl(coin: PortfolioCoinRow): TradeWithPnl {
    const direction: 'LONG' | 'SHORT' = (coin.direction ?? 'LONG').toUpperCase() === 'SHORT' ? 'SHORT' : 'LONG';
    const entryPrice = toNumber(coin.entryPrice) ?? 0;
    const averageEntryPrice = toNumber(coin.averageEntryPrice) ?? entryPrice;
    const currentPrice = toNumber(coin.currentPrice) ?? averageEntryPrice;
    const budget = toNumber(coin.allocatedBudget) ?? toNumber(coin.initialBudget) ?? 0;
    const remainingSizeFrac = toNumber(coin.remainingSizeFrac) ?? 1;

    // Only the part of the position still open earns or loses anything.
    const openBudgetCents = toCents(budget * remainingSizeFrac);
    const units = averageEntryPrice > 0 ? fromCents(openBudgetCents) / averageEntryPrice : 0;
    const movePerUnit = direction === 'SHORT' ? averageEntryPrice - currentPrice : currentPrice - averageEntryPrice;
    const pnlCents = Math.round(movePerUnit * units * CENTS_PER_UNIT);
    const pnlPercent = openBudgetCents > 0 ? (pnlCents / openBudgetCents) * 100 : 0;

    return {
        id: coin.id,
        symbol: coin.symbol,
        direction,
        status: coin.status ?? 'watchlist',
        entryPrice,
        averageEntryPrice,
        currentPrice,
        allocatedBudget: round(budget, 2),
        remainingSizeFrac,
        tp1: toNumber(coin.tp1),
        tp2: toNumber(coin.tp2),
        tp3: toNumber(coin.tp3),
        stopLoss: toNumber(coin.stopLoss),
        supportLevel: toNumber(coin.supportLevel),
        unrealizedPnl: fromCents(pnlCents),
        unrealizedPnlPercent: round(pnlPercent, 2),
        openedAt: coin.createdAt ? coin.createdAt.toISOString() : null,
        priceAsOf: coin.updatedAt ? coin.updatedAt.toISOString() : null,
    };
}

export async function listOpenTrades(): Promise<TradeWithPnl[]> {
    const rows = await db
        .select()
        .from(portfolioCoins)
        // status is nullable on older rows: a NULL status is not an exited position.
        .where(or(ne(portfolioCoins.status, 'exited'), isNull(portfolioCoins.status)))
        .orderBy(portfolioCoins.symbol);

    return rows.map(toTradeWithPnl);
}

/**
 * The average entry price after adding to a position: total money over total units.
 * Exported so it can be unit-tested without a database.
 */
export function weightedAverageEntry(
    previousAverage: number,
    previousBudget: number,
    addPrice: number,
    addBudget: number
): number {
    const previousUnits = previousAverage > 0 ? previousBudget / previousAverage : 0;
    const addedUnits = addPrice > 0 ? addBudget / addPrice : 0;
    const units = previousUnits + addedUnits;
    if (units <= 0) return addPrice;
    return (previousBudget + addBudget) / units;
}

export interface AddToPositionResult {
    trade: TradeWithPnl;
    previousAverageEntryPrice: number;
    addedBudget: number;
    addedAtPrice: number;
}

/**
 * Add to an open position. The new average is total money over total units, not the mean of
 * the two prices, and the fill is recorded as a `dca` transaction so the history stays honest.
 */
export async function addToPosition(id: number, price: number, addBudget: number): Promise<AddToPositionResult> {
    if (!(price > 0)) throw new Error('INVALID_PRICE');
    if (!(addBudget > 0)) throw new Error('INVALID_BUDGET');

    const [coin] = await db.select().from(portfolioCoins).where(eq(portfolioCoins.id, id)).limit(1);
    if (!coin) throw new Error('TRADE_NOT_FOUND');
    if (coin.status === 'exited') throw new Error('TRADE_EXITED');

    const previousAverage = toNumber(coin.averageEntryPrice) ?? toNumber(coin.entryPrice) ?? price;
    const previousBudget = toNumber(coin.allocatedBudget) ?? 0;

    const newBudget = previousBudget + addBudget;
    const newAverage = weightedAverageEntry(previousAverage, previousBudget, price, addBudget);

    const now = new Date();
    const [updated] = await db
        .update(portfolioCoins)
        .set({
            averageEntryPrice: newAverage.toFixed(8),
            allocatedBudget: newBudget.toFixed(2),
            updatedAt: now,
        })
        .where(eq(portfolioCoins.id, id))
        .returning();

    await db.insert(portfolioTransactions).values({
        coinId: id,
        type: 'dca',
        price: price.toFixed(8),
        amount: addBudget.toFixed(2),
    });

    return {
        trade: toTradeWithPnl(updated),
        previousAverageEntryPrice: round(previousAverage, 8),
        addedBudget: round(addBudget, 2),
        addedAtPrice: round(price, 8),
    };
}

export interface TradeTargets {
    tp1?: number | null;
    tp2?: number | null;
    tp3?: number | null;
    stopLoss?: number | null;
    supportLevel?: number | null;
}

/**
 * Edit the levels a trade is planned against. `null` clears a level; `undefined` leaves it.
 */
export async function updateTradeTargets(id: number, targets: TradeTargets): Promise<TradeWithPnl> {
    const [coin] = await db.select().from(portfolioCoins).where(eq(portfolioCoins.id, id)).limit(1);
    if (!coin) throw new Error('TRADE_NOT_FOUND');

    const updates: Partial<typeof portfolioCoins.$inferInsert> = { updatedAt: new Date() };
    const assign = (
        field: 'tp1' | 'tp2' | 'tp3' | 'stopLoss' | 'supportLevel',
        value: number | null | undefined
    ): void => {
        if (value === undefined) return;
        if (value === null) {
            updates[field] = null;
            return;
        }
        if (!Number.isFinite(value) || value <= 0) {
            throw new Error(`INVALID_${field.toUpperCase()}`);
        }
        updates[field] = value.toFixed(8);
    };

    assign('tp1', targets.tp1);
    assign('tp2', targets.tp2);
    assign('tp3', targets.tp3);
    assign('stopLoss', targets.stopLoss);
    assign('supportLevel', targets.supportLevel);

    const [updated] = await db
        .update(portfolioCoins)
        .set(updates)
        .where(eq(portfolioCoins.id, id))
        .returning();

    return toTradeWithPnl(updated);
}
