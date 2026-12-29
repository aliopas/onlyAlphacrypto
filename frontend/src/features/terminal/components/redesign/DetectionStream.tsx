import Link from 'next/link';
import { RadarSignal } from '@/features/home/types';
import { signalCoin } from '../../lib/article';

const TIME_ZONE = 'Africa/Cairo';

function timeInEet(value: string): string {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '--:--';
    return new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        timeZone: TIME_ZONE,
    })
        .format(date)
        .toUpperCase();
}

function firstSentence(text: string): string {
    const trimmed = text.trim();
    const match = trimmed.match(/^[\s\S]{0,200}?[.!?](?=\s|$)/);
    return match ? match[0] : trimmed;
}

interface Props {
    signals: RadarSignal[];
    activeCoin: string;
}

/**
 * The stream is the same list on every terminal page: newest detection first,
 * one line per detection, the edition being read marked as READING.
 */
export function DetectionStream({ signals, activeCoin }: Props) {
    const rows = signals.filter((signal) => signalCoin(signal) && signal.signal);

    return (
        <section id="stream" className="scroll-mt-28 pt-12 sm:pt-16">
            <div className="flex flex-col gap-3 border-b border-[#1c1c1c] pb-5 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#10b981]">
                        Alpha detection stream
                    </p>
                    <h2 className="mt-2.5 text-[22px] font-semibold tracking-[-0.01em] text-white sm:text-[26px]">
                        Every detection, newest first
                    </h2>
                    <p className="mt-2 text-[12px] text-[#7a7a7a]">
                        Each line opens the full analysis for that coin. Times in EET.
                    </p>
                </div>
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5f5f5f]">
                    {rows.length} detections
                </span>
            </div>

            <ul>
                {rows.map((signal) => {
                    const coin = signalCoin(signal);
                    const isActive = coin === activeCoin.toUpperCase();
                    return (
                        <li key={signal.id}>
                            <Link
                                href={`/terminal/${coin.toLowerCase()}`}
                                className={`group flex flex-col gap-1.5 border-b border-[#171717] py-3.5 transition-colors sm:grid sm:grid-cols-[92px_84px_1fr_24px] sm:items-center sm:gap-4 sm:py-4 ${
                                    isActive
                                        ? 'border-l-2 border-l-[#10b981] bg-[#12100c] pl-3 sm:pl-4'
                                        : 'hover:bg-[#0c0c0c]'
                                }`}
                            >
                                <span className="font-mono text-[11px] text-[#7a7a7a]">{timeInEet(signal.createdAt)}</span>
                                <span className="flex items-center gap-2">
                                    <span className="rounded border border-[#f59e0b]/35 bg-[#f59e0b]/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#f59e0b]">
                                        {coin}
                                    </span>
                                </span>
                                <span className="flex flex-wrap items-center gap-2 text-[13.5px] leading-relaxed text-[#c2c2c2] group-hover:text-white">
                                    {firstSentence(signal.signal)}
                                    {isActive && (
                                        <span className="rounded border border-[#10b981]/40 px-1.5 py-px font-mono text-[8px] uppercase tracking-[0.14em] text-[#10b981]">
                                            Reading
                                        </span>
                                    )}
                                </span>
                                <span className="hidden font-mono text-[12px] text-[#3f3f3f] group-hover:text-[#10b981] sm:block">
                                    →
                                </span>
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
