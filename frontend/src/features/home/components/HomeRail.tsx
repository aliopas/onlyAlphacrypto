'use client';

import { ReactNode, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { homeApi } from '@/features/home/api';
import { airdropApi } from '@/features/airdrop/api';
import { MarketMood, TopMover } from '@/features/home/types';
import { UrgentAirdrop } from '@/features/airdrop/types';

const POLL_INTERVAL = 45000;
const MOVER_COUNT = 5;
const AIRDROP_COUNT = 4;

interface HomeRailProps {
    mood: MarketMood | null;
    previousScore?: number;
    lastUpdated?: string;
}

function Panel({ label, title, children }: { label: string; title: string; children: ReactNode }) {
    return (
        <section className="border-t border-[#171717] pt-6">
            <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#10b981]">{label}</h2>
            <p className="mt-2 text-[15px] font-medium text-white">{title}</p>
            <div className="mt-4">{children}</div>
        </section>
    );
}

function money(value: string | number | undefined): string {
    const n = typeof value === 'number' ? value : parseFloat(value ?? '');
    if (!Number.isFinite(n)) return '—';
    if (n >= 1000) return n.toLocaleString('en-US', { maximumFractionDigits: 0 });
    if (n >= 1) return n.toFixed(2);
    return n.toFixed(4);
}

/**
 * The right rail: the same flat, label-first rhythm as the terminal's contents
 * rail, instead of three bordered dashboard cards.
 */
export function HomeRail({ mood, previousScore, lastUpdated }: HomeRailProps) {
    const [liveMood, setLiveMood] = useState<MarketMood | null>(mood);
    const [movers, setMovers] = useState<TopMover[]>([]);
    const [airdrops, setAirdrops] = useState<UrgentAirdrop[]>([]);

    const load = useCallback(async () => {
        const [nextMood, nextMovers, nextAirdrops] = await Promise.all([
            homeApi.getMarketMood(),
            homeApi.getTopMovers(),
            airdropApi.getUrgentAirdrops(),
        ]);
        if (nextMood) setLiveMood(nextMood);
        setMovers(Array.isArray(nextMovers) ? nextMovers : []);
        setAirdrops(Array.isArray(nextAirdrops) ? nextAirdrops : []);
    }, []);

    useEffect(() => {
        load();
        const timer = setInterval(load, POLL_INTERVAL);
        return () => clearInterval(timer);
    }, [load]);

    const score = liveMood?.finalScore ?? liveMood?.score ?? null;
    const delta = score != null && previousScore != null ? score - previousScore : null;

    const ranked = [...movers]
        .sort((a, b) => Math.abs(parseFloat(b.priceChangePercent)) - Math.abs(parseFloat(a.priceChangePercent)))
        .slice(0, MOVER_COUNT);

    return (
        <div className="flex flex-col gap-8">
            <Panel label="Market mood" title={liveMood?.label ?? 'Reading the tape'}>
                {score != null ? (
                    <div>
                        <div className="flex items-baseline gap-3">
                            <span className="font-mono text-[34px] leading-none text-white">{Math.round(score)}</span>
                            <span className="font-mono text-[11px] text-[#6f6f6f]">/ 100</span>
                            {delta != null && delta !== 0 && (
                                <span
                                    className={`font-mono text-[11px] ${
                                        delta > 0 ? 'text-[#10b981]' : 'text-[#ef4444]'
                                    }`}
                                >
                                    {delta > 0 ? '+' : ''}
                                    {Math.round(delta)} today
                                </span>
                            )}
                        </div>
                        <div className="mt-3 h-[3px] w-full bg-[#171717]">
                            <div
                                className="h-[3px] bg-[#10b981]"
                                style={{ width: `${Math.max(0, Math.min(100, score))}%` }}
                            />
                        </div>
                        {lastUpdated && (
                            <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[#5c5c5c]">
                                Updated {new Date(lastUpdated).toLocaleTimeString('en-GB', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                    timeZone: 'Africa/Cairo',
                                })}{' '}
                                EET
                            </p>
                        )}
                    </div>
                ) : (
                    <p className="text-[13px] text-[#6f6f6f]">No mood reading yet today.</p>
                )}
            </Panel>

            <Panel label="Top movers · 24h" title="What is moving">
                {ranked.length === 0 ? (
                    <p className="text-[13px] text-[#6f6f6f]">Waiting for the market feed.</p>
                ) : (
                    <ul className="flex flex-col">
                        {ranked.map((mover) => {
                            const change = parseFloat(mover.priceChangePercent) || 0;
                            return (
                                <li
                                    key={mover.symbol}
                                    className="flex items-baseline justify-between gap-3 border-b border-[#141414] py-2.5 last:border-0"
                                >
                                    <span className="font-mono text-[11px] text-[#9a9a9a]">
                                        {mover.symbol.replace('USDT', '')}
                                    </span>
                                    <span className="font-mono text-[11px] text-[#6f6f6f]">
                                        ${money(mover.lastPrice)}
                                    </span>
                                    <span
                                        className={`font-mono text-[11px] ${
                                            change >= 0 ? 'text-[#10b981]' : 'text-[#ef4444]'
                                        }`}
                                    >
                                        {change >= 0 ? '+' : ''}
                                        {change.toFixed(2)}%
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </Panel>

            <Panel label="Airdrops" title="On the radar">
                {airdrops.length === 0 ? (
                    <p className="text-[13px] text-[#6f6f6f]">
                        Nothing urgent right now.{' '}
                        <Link href="/airdrops" className="text-[#10b981] hover:underline">
                            All airdrops
                        </Link>
                    </p>
                ) : (
                    <ul className="flex flex-col">
                        {airdrops.slice(0, AIRDROP_COUNT).map((drop) => (
                            <li key={drop.id} className="border-b border-[#141414] py-2.5 last:border-0">
                                <Link
                                    href="/airdrops"
                                    className="flex items-baseline justify-between gap-3 transition-colors hover:text-white"
                                >
                                    <span className="truncate text-[13px] text-[#cfcfcf]">{drop.name}</span>
                                    <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.12em] text-[#5c5c5c]">
                                        {drop.daysLeft != null ? `${drop.daysLeft}d` : drop.network}
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}
            </Panel>
        </div>
    );
}
