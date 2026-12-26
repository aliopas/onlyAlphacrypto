import { Request, Response } from 'express';
import { z } from 'zod';
import { logAdminAction } from '../services/adminAudit.service';
import { addToPosition, listOpenTrades, updateTradeTargets } from '../services/tradeAdmin.service';

/**
 * Trades tab endpoints. Kept in their own file rather than appended to the 3,500-line
 * admin.controller.ts: that file stops growing, and the eventual split becomes a pure move.
 */

function getClientIp(req: Request): string {
    return (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim()
        ?? (req.headers['x-real-ip'] as string | undefined)
        ?? req.socket.remoteAddress
        ?? 'unknown';
}

function parseId(req: Request): number | null {
    const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const id = Number.parseInt(raw, 10);
    return Number.isNaN(id) ? null : id;
}

const addToPositionSchema = z.object({
    price: z.coerce.number().positive(),
    budget: z.coerce.number().positive(),
});

const targetsSchema = z.object({
    tp1: z.coerce.number().positive().nullable().optional(),
    tp2: z.coerce.number().positive().nullable().optional(),
    tp3: z.coerce.number().positive().nullable().optional(),
    stopLoss: z.coerce.number().positive().nullable().optional(),
    supportLevel: z.coerce.number().positive().nullable().optional(),
});

const ERROR_STATUS: Record<string, number> = {
    TRADE_NOT_FOUND: 404,
    TRADE_EXITED: 400,
    INVALID_PRICE: 400,
    INVALID_BUDGET: 400,
};

function statusFor(message: string): number {
    if (ERROR_STATUS[message]) return ERROR_STATUS[message];
    if (message.startsWith('INVALID_')) return 400;
    return 500;
}

export async function getTradesHandler(req: Request, res: Response): Promise<void> {
    try {
        const trades = await listOpenTrades();
        const open = trades.filter((t) => t.status === 'active');
        const totalPnl = open.reduce((sum, t) => sum + Math.round(t.unrealizedPnl * 100), 0) / 100;
        const totalBudget = open.reduce((sum, t) => sum + Math.round(t.allocatedBudget * 100), 0) / 100;

        res.json({
            trades,
            summary: {
                openCount: open.length,
                watchlistCount: trades.length - open.length,
                openBudget: totalBudget,
                unrealizedPnl: totalPnl,
                unrealizedPnlPercent: totalBudget > 0 ? Math.round((totalPnl / totalBudget) * 10000) / 100 : 0,
            },
        });
    } catch (error) {
        console.error('[AdminTrades] Failed to list trades:', error instanceof Error ? error.message : String(error));
        res.status(500).json({ error: 'Failed to load trades' });
    }
}

export async function postTradeAddHandler(req: Request, res: Response): Promise<void> {
    const id = parseId(req);
    if (id === null) {
        res.status(400).json({ error: 'Invalid trade ID' });
        return;
    }

    const parsed = addToPositionSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
        res.status(400).json({
            error: 'Invalid add-to-position request',
            details: parsed.error.issues.map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`),
        });
        return;
    }

    const adminEmail = req.adminEmail ?? 'unknown';

    try {
        const result = await addToPosition(id, parsed.data.price, parsed.data.budget);

        await logAdminAction({
            adminEmail,
            action: 'portfolio_add_to_position',
            targetTable: 'portfolio_coins',
            targetId: String(id),
            oldValue: { averageEntryPrice: result.previousAverageEntryPrice },
            newValue: {
                averageEntryPrice: result.trade.averageEntryPrice,
                allocatedBudget: result.trade.allocatedBudget,
                addedBudget: result.addedBudget,
                addedAtPrice: result.addedAtPrice,
            },
            ipAddress: getClientIp(req),
        });

        res.json(result);
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        const status = statusFor(message);
        if (status === 500) {
            console.error('[AdminTrades] Failed to add to position:', message);
            res.status(500).json({ error: 'Failed to add to position' });
            return;
        }
        res.status(status).json({ error: message });
    }
}

export async function patchTradeTargetsHandler(req: Request, res: Response): Promise<void> {
    const id = parseId(req);
    if (id === null) {
        res.status(400).json({ error: 'Invalid trade ID' });
        return;
    }

    const parsed = targetsSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
        res.status(400).json({
            error: 'Invalid targets',
            details: parsed.error.issues.map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`),
        });
        return;
    }

    const adminEmail = req.adminEmail ?? 'unknown';

    try {
        const trade = await updateTradeTargets(id, parsed.data);

        await logAdminAction({
            adminEmail,
            action: 'portfolio_update_targets',
            targetTable: 'portfolio_coins',
            targetId: String(id),
            newValue: {
                tp1: trade.tp1,
                tp2: trade.tp2,
                tp3: trade.tp3,
                stopLoss: trade.stopLoss,
                supportLevel: trade.supportLevel,
            },
            ipAddress: getClientIp(req),
        });

        res.json({ trade });
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        const status = statusFor(message);
        if (status === 500) {
            console.error('[AdminTrades] Failed to update targets:', message);
            res.status(500).json({ error: 'Failed to update targets' });
            return;
        }
        res.status(status).json({ error: message });
    }
}
