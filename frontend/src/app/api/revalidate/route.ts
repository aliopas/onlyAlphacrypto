import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';

/**
 * On-demand revalidation for the API.
 *
 * The blog pages are statically rendered with `revalidate = 3600` and the home page with
 * 60, so a publish used to take up to an hour to appear. The API calls this route after a
 * publish, archive or unpublish with the shared secret in `x-revalidate-secret`.
 *
 * Requires NEXTJS_REVALIDATE_SECRET on the frontend (same value as on the API). With the
 * variable unset this route refuses and publishing still works, just with the old delay.
 */
export async function POST(request: NextRequest) {
    const secret = process.env.NEXTJS_REVALIDATE_SECRET;

    if (!secret) {
        return NextResponse.json(
            { ok: false, error: 'NEXTJS_REVALIDATE_SECRET is not set on the frontend' },
            { status: 503 }
        );
    }

    const provided =
        request.headers.get('x-revalidate-secret') ??
        new URL(request.url).searchParams.get('secret');

    if (provided !== secret) {
        return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }

    let requested: string[] = [];
    try {
        const body = (await request.json()) as { paths?: unknown };
        if (Array.isArray(body.paths)) {
            requested = body.paths.filter((p): p is string => typeof p === 'string');
        }
    } catch {
        // An empty or malformed body is not an error: it just revalidates nothing.
    }

    const accepted: string[] = [];
    const skipped: string[] = [];

    for (const path of requested) {
        // Only same-site paths, and nothing that could climb out of the site root.
        if (path.startsWith('/') && !path.startsWith('//') && !path.includes('..')) {
            revalidatePath(path);
            accepted.push(path);
        } else {
            skipped.push(path);
        }
    }

    return NextResponse.json({ ok: true, revalidated: accepted, skipped });
}
