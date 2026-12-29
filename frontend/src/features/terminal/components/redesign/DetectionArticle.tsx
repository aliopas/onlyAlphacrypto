'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { MasterArticle } from '../../types';
import { RadarSignal } from '@/features/home/types';
import { TRACKED_COINS } from '@/config/coins';
import { TerminalPriceProvider } from './PriceProvider';
import { TerminalPriceChart } from './TerminalPriceChart';
import { LiveText } from './LiveText';
import { KeyLevels } from './KeyLevels';
import { DetectionStream } from './DetectionStream';
import { TerminalContentsRail, TerminalContentsStrip } from './TerminalContents';
import { splitLead, labelParagraphs, readTimeMinutes, signalCoin, TocItem } from '../../lib/article';
import { parseKeyLevels } from '../../lib/levels';

const TIME_ZONE = 'Africa/Cairo';

const SECTIONS: TocItem[] = [
    { id: 'catalyst', num: '01', label: 'Core catalyst', short: 'Catalyst' },
    { id: 'context', num: '02', label: 'Market context', short: 'Context' },
    { id: 'impact', num: '03', label: 'Strategic impact', short: 'Impact' },
    { id: 'levels', num: '04', label: 'Key levels', short: 'Levels' },
];

function detectedTime(value: string | null | undefined): string {
    if (!value) return '--:--';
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

function detectedDate(value: string | null | undefined): string {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: TIME_ZONE,
    }).format(date);
}

function biasClasses(sentiment: string | null | undefined): string {
    switch ((sentiment ?? '').toLowerCase()) {
        case 'bullish':
            return 'border-[#10b981]/40 bg-[#10b981]/10 text-[#10b981]';
        case 'bearish':
            return 'border-[#ef4444]/40 bg-[#ef4444]/10 text-[#ef4444]';
        case 'volatile':
            return 'border-[#f59e0b]/40 bg-[#f59e0b]/10 text-[#f59e0b]';
        default:
            return 'border-[#2f2f2f] bg-[#141414] text-[#9a9a9a]';
    }
}

interface Props {
    coin: string;
    article: MasterArticle | null;
    signals: RadarSignal[];
}

export function DetectionArticle({ coin, article, signals }: Props) {
    const symbol = coin.toUpperCase();

    // Deep links (/terminal#impact) have to scroll once the sections exist.
    useEffect(() => {
        const target = window.location.hash.replace('#', '');
        if (!target) return;
        const node = document.getElementById(target);
        if (node) requestAnimationFrame(() => node.scrollIntoView({ block: 'start' }));
    }, []);
    const detection = signals.find((signal) => signalCoin(signal) === symbol) ?? null;
    const bias = article?.sentiment ?? detection?.sentiment ?? null;
    const detectedAt = detection?.createdAt ?? article?.createdAt ?? null;
    const lead = splitLead(article?.marketContext);
    const levels = parseKeyLevels(article?.technicalLevels, article?.strategicImpact);
    const minutes = readTimeMinutes(
        article?.marketContext,
        article?.coreCatalyst,
        article?.strategicImpact
    );

    const bodySection = (
        id: string,
        num: string,
        label: string,
        children: React.ReactNode
    ) => (
        <section id={id} className="scroll-mt-32 pt-9">
            <p className="font-mono text-[11px] tracking-[0.12em] text-[#10b981]">{num}</p>
            <h2 className="mt-1.5 text-[19px] font-semibold tracking-[-0.01em] text-white sm:text-[21px]">
                {label}
            </h2>
            <div className="mt-3.5 space-y-4 text-[15px] leading-[1.85] text-[#b6b6b6] sm:text-[15.5px]">
                {children}
            </div>
        </section>
    );

    return (
        <TerminalPriceProvider coin={symbol}>
            <article>
                <header className="pt-10 sm:pt-14">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#6f6f6f]">
                        <span>Terminal</span>
                        <span className="text-[#262626]">|</span>
                        <span className="rounded border border-[#f59e0b]/40 bg-[#f59e0b]/10 px-2 py-0.5 text-[#f59e0b]">
                            {symbol}
                        </span>
                        {bias && (
                            <span className={`rounded border px-2 py-0.5 ${biasClasses(bias)}`}>
                                Bias · {bias}
                            </span>
                        )}
                        <span className="text-[#262626]">|</span>
                        <span>Detected {detectedTime(detectedAt)}</span>
                    </div>

                    <h1 className="mt-5 max-w-[820px] text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] text-[#f5f5f5] sm:text-[42px] lg:text-[46px]">
                        {article?.headline ?? `${symbol} market analysis`}
                    </h1>

                    {article?.hook && (
                        <p className="mt-4 max-w-[640px] text-[16px] leading-[1.6] text-[#a6a6a6] sm:text-[17px]">
                            {article.hook}
                        </p>
                    )}

                    <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 text-[12px] text-[#7d7d7d]">
                        <span className="grid h-[22px] w-[22px] place-items-center rounded-full border border-[#10b981]/40 font-mono text-[8px] text-[#10b981]">
                            0A
                        </span>
                        <span className="text-[#9a9a9a]">OnlyAlpha Research</span>
                        <span className="text-[#3a3a3a]">·</span>
                        <span className="font-mono text-[11px] text-[#6f6f6f]">
                            {detectedDate(detectedAt)}
                            {detectedAt ? ', ' : ''}
                            {detectedAt ? detectedTime(detectedAt) : ''}
                        </span>
                        <span className="text-[#3a3a3a]">·</span>
                        <span className="font-mono text-[11px] text-[#6f6f6f]">{minutes} min read</span>
                    </div>
                </header>

                <div
                    id="coverage"
                    className="scrollbar-hidden mt-8 flex items-center gap-3 overflow-x-auto border-y border-[#1c1c1c] py-4"
                >
                    <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.22em] text-[#5c5c5c]">
                        Coverage
                    </span>
                    <div className="flex items-center gap-2">
                        {TRACKED_COINS.map((item) => {
                            const isActive = item.toUpperCase() === symbol;
                            return (
                                <Link
                                    key={item}
                                    href={`/terminal/${item.toLowerCase()}`}
                                    aria-current={isActive ? 'page' : undefined}
                                    className={`shrink-0 rounded-full border px-2.5 py-1 font-mono text-[10.5px] uppercase tracking-[0.08em] transition-colors ${
                                        isActive
                                            ? 'border-[#10b981] bg-[#10b981]/10 text-[#10b981]'
                                            : 'border-[#262626] text-[#8a8a8a] hover:border-[#3a3a3a] hover:text-white'
                                    }`}
                                >
                                    {item}
                                </Link>
                            );
                        })}
                    </div>
                </div>

                <TerminalContentsStrip items={SECTIONS} />

                <div className="lg:flex lg:items-start lg:gap-10">
                    <div className="min-w-0 flex-1 lg:max-w-[820px]">
                        {lead.lead ? (
                            <LiveText
                                text={lead.lead}
                                className="mt-8 text-[18px] leading-[1.75] text-[#dcdcdc] sm:text-[19.5px]"
                            />
                        ) : (
                            <p className="mt-8 text-[16px] text-[#8a8a8a]">
                                No published analysis for {symbol} yet. The detection stream below is still live.
                            </p>
                        )}

                        <TerminalPriceChart coin={symbol} />

                        {article?.coreCatalyst && bodySection('catalyst', '01', 'Core catalyst', <LiveText text={article.coreCatalyst} className="" />)}

                        {(lead.rest || article?.marketContext) &&
                            bodySection(
                                'context',
                                '02',
                                'Market context',
                                <LiveText text={lead.rest || article?.marketContext || ''} className="" />
                            )}

                        {article?.strategicImpact &&
                            bodySection(
                                'impact',
                                '03',
                                'Strategic impact',
                                <>
                                    {labelParagraphs(article.strategicImpact).map((paragraph, index) => (
                                        <p key={index}>
                                            {paragraph.label && (
                                                <strong className="font-semibold text-white">
                                                    {paragraph.label}.
                                                </strong>
                                            )}{' '}
                                            <LiveText text={paragraph.text} as="span" />
                                        </p>
                                    ))}
                                </>
                            )}

                        {Object.values(levels).some(Boolean) &&
                            bodySection('levels', '04', 'Key levels', <KeyLevels levels={levels} />)}

                        <p className="mt-10 text-center font-mono text-[10px] uppercase tracking-[0.14em] text-[#4f4f4f]">
                            Not financial advice. Algorithmic research for educational use only.
                        </p>
                    </div>

                    <TerminalContentsRail items={SECTIONS} />
                </div>

                <DetectionStream signals={signals} activeCoin={symbol} />
            </article>
        </TerminalPriceProvider>
    );
}
