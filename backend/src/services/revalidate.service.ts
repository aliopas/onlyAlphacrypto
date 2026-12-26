import { env } from '../config/env';
import { logger } from '../utils/logger';

const REVALIDATE_TIMEOUT_MS = 5000;

/**
 * Ask the Next.js frontend to revalidate the pages a publish touched.
 *
 * This is deliberately best effort. Publishing must not fail because the frontend is
 * down or the shared secret is not set yet; without it the pages still refresh on
 * their own ISR timers (60s on the home page, 3600s on the blog). What it fixes is the
 * "I published it and nothing happened for an hour" case.
 *
 * Requires NEXTJS_BASE_URL and NEXTJS_REVALIDATE_SECRET on the API, and
 * NEXTJS_REVALIDATE_SECRET on the frontend. Same value on both sides.
 */
export async function revalidatePaths(paths: string[]): Promise<boolean> {
    const base = env.NEXTJS_BASE_URL;
    const secret = env.NEXTJS_REVALIDATE_SECRET;

    if (!base || !secret) {
        logger.info(
            '[Revalidate] Skipped %s: NEXTJS_BASE_URL and NEXTJS_REVALIDATE_SECRET are not both set',
            paths.join(', ')
        );
        return false;
    }
    if (paths.length === 0) {
        return false;
    }

    try {
        const response = await fetch(`${base.replace(/\/+$/, '')}/api/revalidate`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-revalidate-secret': secret,
            },
            body: JSON.stringify({ paths }),
            signal: AbortSignal.timeout(REVALIDATE_TIMEOUT_MS),
        });

        if (!response.ok) {
            logger.warn('[Revalidate] Frontend answered %d for %s', response.status, paths.join(', '));
            return false;
        }

        logger.info('[Revalidate] Revalidated %s', paths.join(', '));
        return true;
    } catch (error) {
        logger.warn(
            '[Revalidate] Could not reach %s: %s',
            base,
            error instanceof Error ? error.message : String(error)
        );
        return false;
    }
}

/**
 * The public paths a snapshot lives on. Weekly editions render on /blog/market-context,
 * coin editions on /blog/<symbol>, and both are listed on /blog.
 */
export function pathsForSnapshot(kind: string, symbol?: string | null): string[] {
    const paths = new Set<string>(['/', '/blog']);

    if (kind === 'coin') {
        if (symbol) {
            paths.add(`/blog/${symbol.toLowerCase()}`);
        }
    } else {
        paths.add('/blog/market-context');
    }

    return Array.from(paths);
}
