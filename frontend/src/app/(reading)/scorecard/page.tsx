import type { Metadata } from 'next';
import { SITE_URL } from '@/lib/constants';
import { TerminalShell } from '@/features/terminal/components/redesign/TerminalShell';
import { getScorecard } from '@/features/scorecard/api';
import type { ScorecardCall, ScorecardData } from '@/features/scorecard/types';

export const revalidate = 60;

export const metadata: Metadata = {
    title: 'Scorecard — published calls and the model portfolio',
    description:
        'Every call OnlyAlpha published, with its entry, targets and stop, and the model portfolio that follows them. Educational simulation, not financial advice.',
    robots: { index: true, follow: true },
    alternates: { canonical: `${SITE_URL}/scorecard` },
    openGraph: {
        title: 'Scorecard — published calls and the model portfolio',
        description:
            'Every call OnlyAlpha published, with its entry, targets and stop, and the model portfolio that follows them.',
        url: `${SITE_URL}/scorecard`,
        siteName: 'OnlyAlpha',
        type: 'website',
        images: [
            {
                url: `${SITE_URL}/opengraph-image.png`,
                width: 1200,
                height: 630,
                alt: 'OnlyAlpha Scorecard',
            },
        ],
    },
    twitter: {
        card: 'summary_large_image',
        title: 'Scorecard — published calls and the model portfolio',
        description:
            'Every call OnlyAlpha published, with its entry, targets and stop, and the model portfolio that follows them.',
        images: [`${SITE_URL}/opengraph-image.png`],
    },
};

const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: 'Terminal', item: `${SITE_URL}/terminal` },
        { '@type': 'ListItem', position: 3, name: 'Scorecard', item: `${SITE_URL}/scorecard` },
    ],
};

function money(value: number | null | undefined, digits = 0): string {
    if (value === null || value === undefined || Number.isNaN(value)) return 'n/a';
    return value.toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
    });
}

function price(value: string | number | null | undefined): string {
    if (value === null || value === undefined || value === '') return 'n/a';
    const num = typeof value === 'number' ? value : Number.parseFloat(value);
    if (Number.isNaN(num)) return 'n/a';
    return `$${num < 1 ? num.toFixed(4) : num.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
}

function percent(value: number | null | undefined): string {
    if (value === null || value === undefined || Number.isNaN(value)) return 'n/a';
    const sign = value > 0 ? '+' : '';
    return `${sign}${value.toFixed(2)}%`;
}

function shortDate(value: string | null | undefined): string {
    if (!value) return 'n/a';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'n/a';
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function pnlOf(call: ScorecardCall): number | null {
    const entry = Number.parseFloat(call.entryPrice);
    const now = call.currentPrice === null ? Number.NaN : Number.parseFloat(call.currentPrice);
    if (Number.isNaN(entry) || Number.isNaN(now) || entry === 0) return null;
    return ((now - entry) / entry) * 100;
}

function SectionTitle({ eyebrow, title, children }: { eyebrow: string; title: string; children?: React.ReactNode }) {
    return (
        <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
                <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#10b981]">{eyebrow}</h2>
                <p className="mt-2.5 text-[22px] font-semibold tracking-[-0.01em] text-white">{title}</p>
            </div>
            {children}
        </div>
    );
}

function EmptyNote({ title, body }: { title: string; body: string }) {
    return (
        <div className="mt-6 rounded border border-[#1c1c1c] bg-[#0a0a0a] px-5 py-8">
            <p className="text-[15px] font-medium text-[#d4d4d4]">{title}</p>
            <p className="mt-2 max-w-[560px] text-[13.5px] leading-[1.65] text-[#7a7a7a]">{body}</p>
        </div>
    );
}

function StatusPill({ status }: { status: string }) {
    const open = status.toLowerCase() === 'active';
    return (
        <span
            className={`inline-block rounded-full border px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.12em] ${
                open
                    ? 'border-[#10b981]/40 bg-[#10b981]/10 text-[#10b981]'
                    : 'border-[#2a2a2a] text-[#8a8a8a]'
            }`}
        >
            {open ? 'Open' : status}
        </span>
    );
}

function CallRows({ calls }: { calls: ScorecardCall[] }) {
    return (
        <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left">
                <thead>
                    <tr className="border-b border-[#1c1c1c] font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#5c5c5c]">
                        <th className="py-2.5 pr-4 font-normal">Asset</th>
                        <th className="py-2.5 pr-4 font-normal">Called</th>
                        <th className="py-2.5 pr-4 font-normal">Entry</th>
                        <th className="py-2.5 pr-4 font-normal">Targets</th>
                        <th className="py-2.5 pr-4 font-normal">Stop</th>
                        <th className="py-2.5 pr-4 font-normal">Now</th>
                        <th className="py-2.5 pr-4 font-normal">Move</th>
                        <th className="py-2.5 font-normal">Status</th>
                    </tr>
                </thead>
                <tbody>
                    {calls.map((call) => {
                        const pnl = pnlOf(call);
                        const targets = [call.tp1, call.tp2, call.tp3].filter(Boolean).map((t) => price(t)).join(' · ');
                        return (
                            <tr key={call.id} className="border-b border-[#141414] align-top">
                                <td className="py-3.5 pr-4">
                                    <span className="font-mono text-[12.5px] uppercase tracking-[0.08em] text-white">
                                        {call.symbol}
                                    </span>
                                    {call.signalClassification && (
                                        <span className="mt-1 block font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#6f6f6f]">
                                            {call.signalClassification}
                                        </span>
                                    )}
                                </td>
                                <td className="py-3.5 pr-4 font-mono text-[11.5px] text-[#8a8a8a]">{shortDate(call.createdAt)}</td>
                                <td className="py-3.5 pr-4 font-mono text-[11.5px] text-[#d4d4d4]">{price(call.entryPrice)}</td>
                                <td className="py-3.5 pr-4 font-mono text-[11.5px] text-[#8a8a8a]">{targets || 'n/a'}</td>
                                <td className="py-3.5 pr-4 font-mono text-[11.5px] text-[#8a8a8a]">{price(call.stopLoss)}</td>
                                <td className="py-3.5 pr-4 font-mono text-[11.5px] text-[#d4d4d4]">{price(call.currentPrice)}</td>
                                <td
                                    className={`py-3.5 pr-4 font-mono text-[11.5px] ${
                                        pnl === null ? 'text-[#6f6f6f]' : pnl >= 0 ? 'text-[#10b981]' : 'text-[#ef4444]'
                                    }`}
                                >
                                    {percent(pnl)}
                                </td>
                                <td className="py-3.5">
                                    <StatusPill status={call.status} />
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}

function RailStat({ label, value, note }: { label: string; value: string; note?: string }) {
    return (
        <div className="border-b border-[#171717] pb-4">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#6f6f6f]">{label}</p>
            <p className="mt-2 font-mono text-[19px] text-white">{value}</p>
            {note && <p className="mt-1 font-mono text-[10px] text-[#5c5c5c]">{note}</p>}
        </div>
    );
}

export default async function ScorecardPage() {
    const data: ScorecardData | null = await getScorecard();
    const summary = data?.summary ?? null;
    const calls = data?.active ?? [];
    const watchlist = data?.watchlist ?? [];
    const today = new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'Africa/Cairo',
    });

    return (
        <>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
            <TerminalShell>
                <div className="grid gap-10 pt-10 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-14 lg:pt-14">
                    <div className="min-w-0">
                        <header className="border-b border-[#171717] pb-10">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#6f6f6f]">
                                <span className="text-[#10b981]">OnlyAlpha</span>
                                <span className="text-[#262626]">|</span>
                                <span>Scorecard</span>
                                <span className="text-[#262626]">|</span>
                                <span>{today}</span>
                            </div>

                            <h1 className="mt-5 max-w-[820px] text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] text-[#f5f5f5] sm:text-[42px] lg:text-[46px]">
                                Every call, on the record
                            </h1>
                            <p className="mt-4 max-w-[640px] text-[16px] leading-[1.6] text-[#a6a6a6] sm:text-[17px]">
                                What we published, at what price, and where it stands now. The calls are written
                                down when they are made and the portfolio follows them with real entries, so the
                                record is the same one we could have quoted at the time.
                            </p>

                            <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-[11px] text-[#6f6f6f]">
                                <span>{calls.length} open {calls.length === 1 ? 'call' : 'calls'}</span>
                                <span className="text-[#3a3a3a]">·</span>
                                <span>{watchlist.length} on watch</span>
                                <span className="text-[#3a3a3a]">·</span>
                                <span>Educational simulation</span>
                                <span className="text-[#3a3a3a]">·</span>
                                <span>Not financial advice</span>
                            </div>
                        </header>

                        <section id="track-record" className="border-b border-[#171717] py-10">
                            <SectionTitle eyebrow="Track record" title="The calls we published" />
                            <p className="mt-3 max-w-[620px] text-[14px] leading-[1.65] text-[#8a8a8a]">
                                A call enters this table the day it is published, with its entry, its targets and the
                                level that would have proven it wrong. Nothing is added afterwards.
                            </p>

                            {calls.length > 0 ? (
                                <CallRows calls={calls} />
                            ) : (
                                <EmptyNote
                                    title="No calls published yet."
                                    body="When the first call is written down it appears here with its entry, targets and stop, and it stays after it closes so the record keeps its shape."
                                />
                            )}
                        </section>

                        <section id="portfolio" className="border-b border-[#171717] py-10">
                            <SectionTitle eyebrow="Model portfolio" title="Where the capital sits" />
                            <p className="mt-3 max-w-[620px] text-[14px] leading-[1.65] text-[#8a8a8a]">
                                One simulated account, funded once, moved only by the calls above. Sizes are the
                                amount committed to each position, not the price paid.
                            </p>

                            {calls.length > 0 ? (
                                <div className="mt-5 overflow-x-auto">
                                    <table className="w-full min-w-[520px] border-collapse text-left">
                                        <thead>
                                            <tr className="border-b border-[#1c1c1c] font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#5c5c5c]">
                                                <th className="py-2.5 pr-4 font-normal">Asset</th>
                                                <th className="py-2.5 pr-4 font-normal">Committed</th>
                                                <th className="py-2.5 pr-4 font-normal">Entry</th>
                                                <th className="py-2.5 pr-4 font-normal">Now</th>
                                                <th className="py-2.5 font-normal">Move</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {calls.map((call) => {
                                                const pnl = pnlOf(call);
                                                return (
                                                    <tr key={call.id} className="border-b border-[#141414]">
                                                        <td className="py-3.5 pr-4 font-mono text-[12.5px] uppercase tracking-[0.08em] text-white">
                                                            {call.symbol}
                                                        </td>
                                                        <td className="py-3.5 pr-4 font-mono text-[11.5px] text-[#d4d4d4]">
                                                            {money(Number.parseFloat(call.allocatedBudget))}
                                                        </td>
                                                        <td className="py-3.5 pr-4 font-mono text-[11.5px] text-[#8a8a8a]">
                                                            {price(call.entryPrice)}
                                                        </td>
                                                        <td className="py-3.5 pr-4 font-mono text-[11.5px] text-[#d4d4d4]">
                                                            {price(call.currentPrice)}
                                                        </td>
                                                        <td
                                                            className={`py-3.5 font-mono text-[11.5px] ${
                                                                pnl === null ? 'text-[#6f6f6f]' : pnl >= 0 ? 'text-[#10b981]' : 'text-[#ef4444]'
                                                            }`}
                                                        >
                                                            {percent(pnl)}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <EmptyNote
                                    title="The account is all cash."
                                    body={`No position is open. The simulated capital sits uncommitted until a call is published and sized; the balance is ${money(
                                        summary?.cashBalance ?? null
                                    )} today.`}
                                />
                            )}
                        </section>

                        <section className="py-10">
                            <SectionTitle eyebrow="On watch" title="Read but not called">
                                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5c5c5c]">
                                    {watchlist.length} tracked
                                </span>
                            </SectionTitle>
                            <p className="mt-3 max-w-[620px] text-[14px] leading-[1.65] text-[#8a8a8a]">
                                Assets under observation. A watch entry is not a call and never enters the track
                                record; it is what we are still reading.
                            </p>

                            {watchlist.length > 0 ? (
                                <CallRows calls={watchlist} />
                            ) : (
                                <EmptyNote
                                    title="Nothing on watch."
                                    body="Assets being read before a call is made are listed here, with no position and no result."
                                />
                            )}
                        </section>
                    </div>

                    <aside className="flex flex-col gap-4 pb-10 lg:sticky lg:top-[84px] lg:self-start">
                        <div className="flex flex-col gap-4">
                            <RailStat label="Model capital" value={money(summary?.totalCapital ?? null)} />
                            <RailStat
                                label="Account value"
                                value={money(summary?.currentValue ?? null)}
                                note={summary ? `${percent(summary.totalPnlPercent)} since funding` : undefined}
                            />
                            <RailStat label="Cash" value={money(summary?.cashBalance ?? null)} />
                            <RailStat
                                label="Deployed"
                                value={money(summary?.deployed ?? null)}
                                note={summary ? `${summary.activeCoins} open ${summary.activeCoins === 1 ? 'position' : 'positions'}` : undefined}
                            />
                        </div>

                        <div className="mt-2 rounded border border-[#1c1c1c] bg-[#0a0a0a] p-4">
                            <p className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#6f6f6f]">How this is kept</p>
                            <p className="mt-2 text-[12.5px] leading-[1.6] text-[#8a8a8a]">
                                Entries are typed in by hand from the published call, and a call is closed only when
                                its exit is known. Nothing on this page is generated or backfilled.
                            </p>
                        </div>
                    </aside>
                </div>
            </TerminalShell>
        </>
    );
}
