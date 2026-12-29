import Link from 'next/link';
import { RadarSignal } from '@/features/home/types';

interface DetectionIndexProps {
    signals: RadarSignal[];
}

function timeLabel(signal: RadarSignal): string {
    if (signal.formattedTime) return signal.formattedTime;
    const d = new Date(signal.createdAt);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Africa/Cairo',
    });
}

function biasTone(sentiment: string): string {
    const s = sentiment.toLowerCase();
    if (s.includes('bull')) return 'text-[#10b981]';
    if (s.includes('bear')) return 'text-[#ef4444]';
    return 'text-[#f59e0b]';
}

/**
 * Detections as an index list: one line each, newest first, the same shape the
 * terminal uses at the bottom of an article. Replaces the card column.
 */
export function DetectionIndex({ signals }: DetectionIndexProps) {
    if (signals.length === 0) {
        return (
            <section className="py-10" aria-labelledby="detections-heading">
                <h2 id="detections-heading" className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#10b981]">
                    Alpha detection stream
                </h2>
                <p className="mt-4 text-[15px] text-[#6f6f6f]">
                    No detections yet today. The radar posts here as soon as something moves.
                </p>
            </section>
        );
    }

    return (
        <section className="py-10" aria-labelledby="detections-heading">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h2
                    id="detections-heading"
                    className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#10b981]"
                >
                    Alpha detection stream
                </h2>
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5c5c5c]">
                    {signals.length} today
                </span>
            </div>
            <p className="mt-2.5 text-[22px] font-semibold tracking-[-0.01em] text-white sm:text-[26px]">
                Every detection, newest first
            </p>
            <p className="mt-2 text-[13px] text-[#6f6f6f]">
                Each line opens the full analysis for that coin. Times in EET.
            </p>

            <ul className="mt-6 border-t border-[#171717]">
                {signals.map((signal) => {
                    const coin = (signal.coin ?? '').toUpperCase();
                    const href = coin ? `/terminal/${coin.toLowerCase()}` : '/terminal';
                    return (
                        <li key={signal.id} className="border-b border-[#141414]">
                            <Link
                                href={href}
                                className="group flex flex-col gap-1 py-4 transition-colors sm:flex-row sm:items-baseline sm:gap-5"
                            >
                                <span className="w-16 shrink-0 font-mono text-[11px] text-[#5c5c5c]">
                                    {timeLabel(signal)}
                                </span>
                                <span className="w-12 shrink-0 font-mono text-[11px] text-[#8a8a8a]">
                                    {coin || '—'}
                                </span>
                                <span className="flex-1 text-[14.5px] leading-[1.5] text-[#cfcfcf] transition-colors group-hover:text-white">
                                    {signal.signal}
                                </span>
                                <span
                                    className={`shrink-0 font-mono text-[10px] uppercase tracking-[0.14em] ${biasTone(
                                        signal.sentiment ?? ''
                                    )}`}
                                >
                                    {signal.sentiment}
                                </span>
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
