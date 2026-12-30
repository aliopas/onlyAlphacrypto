import Link from 'next/link';
import { AlphaFocus, RadarSignal } from '@/features/home/types';

interface HomeLeadProps {
    alpha: AlphaFocus | null;
    newest: RadarSignal | null;
}

function biasTone(sentiment: string | undefined): string {
    const s = (sentiment ?? '').toLowerCase();
    if (s.includes('bull')) return 'border-[#10b981]/40 bg-[#10b981]/10 text-[#10b981]';
    if (s.includes('bear')) return 'border-[#ef4444]/40 bg-[#ef4444]/10 text-[#ef4444]';
    return 'border-[#f59e0b]/40 bg-[#f59e0b]/10 text-[#f59e0b]';
}

/**
 * The one story the page opens on: the day's alpha focus when there is one,
 * otherwise the newest detection. A reading page needs a lead, not a grid.
 */
export function HomeLead({ alpha, newest }: HomeLeadProps) {
    const coin = (alpha?.coin || newest?.coin || '').toUpperCase();
    const kicker = alpha ? "Today's focus" : 'Latest detection';
    const headline = alpha
        ? alpha.summary?.split(/(?<=\.)\s/)[0] ?? `${coin} is the focus today`
        : newest?.signal ?? 'No detection yet today';
    const deck = alpha ? alpha.summary : newest?.signal ?? '';
    const tone = biasTone(alpha ? (alpha.verdict ?? '') : newest?.sentiment);
    const label = (alpha?.verdict || newest?.sentiment || 'neutral').toLowerCase();
    const href = coin ? `/terminal/${coin.toLowerCase()}` : '/terminal';

    return (
        <section className="border-b border-[#171717] pb-10" aria-labelledby="lead-heading">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#6f6f6f]">
                <span className="text-[#10b981]">{kicker}</span>
                {coin && (
                    <>
                        <span className="text-[#262626]">|</span>
                        <span className="rounded border border-[#f59e0b]/40 bg-[#f59e0b]/10 px-2 py-0.5 text-[#f59e0b]">
                            {coin}
                        </span>
                    </>
                )}
                <span className={`rounded border px-2 py-0.5 ${tone}`}>Bias · {label}</span>
            </div>

            <h2
                id="lead-heading"
                className="mt-5 max-w-[820px] text-[28px] font-semibold leading-[1.12] tracking-[-0.02em] text-[#f5f5f5] sm:text-[36px]"
            >
                <Link href={href} className="transition-colors hover:text-white">
                    {headline}
                </Link>
            </h2>

            {deck && deck !== headline && (
                <p className="mt-4 max-w-[640px] text-[16px] leading-[1.6] text-[#a6a6a6]">
                    {deck}
                </p>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-[#7d7d7d]">
                <Link
                    href={href}
                    className="inline-flex items-center gap-2 border-b border-[#2a2a2a] pb-0.5 text-[#d4d4d4] transition-colors hover:border-[#10b981] hover:text-white"
                >
                    Read the {coin || 'market'} analysis
                    <span aria-hidden>→</span>
                </Link>
                {alpha?.confidence != null && (
                    <span className="font-mono text-[11px] text-[#6f6f6f]">
                        Confidence {Math.round(alpha.confidence)}%
                    </span>
                )}
            </div>
        </section>
    );
}
