import type { Metadata } from 'next';
import Link from 'next/link';
import { SITE_URL } from '@/lib/constants';
import { TRACKED_COINS } from '@/config/coins';
import { homeApi } from '@/features/home/api';
import { TerminalShell } from '@/features/terminal/components/redesign/TerminalShell';
import { HomeLead } from '@/features/home/components/HomeLead';
import { DetectionIndex } from '@/features/home/components/DetectionIndex';
import { MarketMoodGauge } from '@/features/home/components/MarketMoodGauge';
import { TopMovers } from '@/features/home/components/TopMovers';
import { AirdropWatchlist } from '@/features/home/components/AirdropWatchlist';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'OnlyAlpha — AI-Powered Crypto Intelligence | Real-Time Market Analysis',
  description:
    'Real-time AI crypto analysis for Bitcoin, Ethereum, Solana, and top assets. Market intelligence, algorithmic signals, airdrop tracking, and on-chain context — free.',
  keywords: [
    'AI crypto analysis',
    'crypto market intelligence',
    'real-time crypto analysis',
    'Bitcoin AI analysis',
    'Ethereum market intelligence',
    'crypto signals dashboard',
    'airdrop tracker',
    'OnlyAlpha',
  ],
  robots: { index: true, follow: true },
  openGraph: {
    title: 'OnlyAlpha — AI-Powered Crypto Intelligence',
    description:
      'Real-time AI market analysis, algorithmic signals, airdrop tracking, and on-chain intelligence for crypto market participants.',
    url: SITE_URL,
    siteName: 'OnlyAlpha',
    type: 'website',
    images: [
      {
        url: `${SITE_URL}/opengraph-image.png`,
        width: 1200,
        height: 630,
        alt: 'OnlyAlpha — AI-Powered Crypto Intelligence',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'OnlyAlpha — AI-Powered Crypto Intelligence',
    description:
      'Real-time AI market analysis, algorithmic signals, airdrop tracking, and on-chain intelligence for crypto market participants.',
    images: [`${SITE_URL}/opengraph-image.png`],
  },
  alternates: { canonical: SITE_URL },
};

const websiteJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'OnlyAlpha',
  url: SITE_URL,
  description: 'AI-Powered Crypto Intelligence Platform',
  potentialAction: {
    '@type': 'SearchAction',
    target: {
      '@type': 'EntryPoint',
      urlTemplate: `${SITE_URL}/terminal?coin={search_term_string}`,
    },
    'query-input': 'required name=search_term_string',
  },
  publisher: {
    '@type': 'Organization',
    name: 'OnlyAlpha',
    url: SITE_URL,
    logo: { '@type': 'ImageObject', url: `${SITE_URL}/icon` },
  },
};

export default async function HomePage() {
  const [alpha, signals, mood, moodHistory] = await Promise.all([
    homeApi.getAlphaFocus(),
    homeApi.getRadarSignals(),
    homeApi.getMarketMood(),
    homeApi.getMarketMoodHistory(),
  ]);

  const previousScore = moodHistory.length >= 2
    ? (moodHistory[1]?.finalScore ?? moodHistory[1]?.score)
    : undefined;
  const lastUpdated = moodHistory[0]?.createdAt;

  const newest = signals[0] ?? null;
  const today = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Africa/Cairo',
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
      />
      <TerminalShell>
        <div className="grid gap-10 pt-10 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-14 lg:pt-14">
          <div className="min-w-0">
            <header className="border-b border-[#171717] pb-10">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#6f6f6f]">
                <span className="text-[#10b981]">OnlyAlpha</span>
                <span className="text-[#262626]">|</span>
                <span>Live market intelligence</span>
                <span className="text-[#262626]">|</span>
                <span>{today}</span>
              </div>

              <h1 className="mt-5 max-w-[820px] text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] text-[#f5f5f5] sm:text-[42px] lg:text-[46px]">
                The crypto market, read live
              </h1>
              <p className="mt-4 max-w-[640px] text-[16px] leading-[1.6] text-[#a6a6a6] sm:text-[17px]">
                What moved, why it matters, and where the levels sit. One page, newest first,
                written to be read rather than scanned.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-[11px] text-[#6f6f6f]">
                <span>{TRACKED_COINS.length} assets tracked</span>
                <span className="text-[#3a3a3a]">·</span>
                <span>{signals.length} detections today</span>
                <span className="text-[#3a3a3a]">·</span>
                <span>Not financial advice</span>
              </div>
            </header>

            <div className="pt-10">
              <HomeLead alpha={alpha} newest={newest} />
            </div>

            <DetectionIndex signals={signals} />

            <section id="coverage" className="border-t border-[#171717] py-10">
              <h2 className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#10b981]">
                Coverage
              </h2>
              <p className="mt-2.5 text-[22px] font-semibold tracking-[-0.01em] text-white">
                The assets we read
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                {TRACKED_COINS.map((coin) => (
                  <Link
                    key={coin}
                    href={`/terminal/${coin.toLowerCase()}`}
                    className="rounded border border-[#262626] px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.1em] text-[#9a9a9a] transition-colors hover:border-[#10b981]/50 hover:text-white"
                  >
                    {coin}
                  </Link>
                ))}
              </div>
            </section>
          </div>

          <aside className="flex flex-col gap-4 pb-10 lg:sticky lg:top-[84px] lg:self-start">
            <MarketMoodGauge mood={mood} previousScore={previousScore} lastUpdated={lastUpdated} />
            <TopMovers />
            <AirdropWatchlist />
          </aside>
        </div>
      </TerminalShell>
    </>
  );
}
