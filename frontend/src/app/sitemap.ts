import type { MetadataRoute } from 'next';

/**
 * lastModified is only ever a real content date. Where no date exists it is omitted,
 * because Next re-runs this file on every build and a fabricated `new Date()` would
 * claim every URL changed on every deploy.
 */
import { airdropApi } from '@/features/airdrop/api';
import { terminalApi } from '@/features/terminal/api';
import { AirdropProject } from '@/features/airdrop/types';
import { SITE_URL } from '@/lib/constants';
import { TRACKED_COINS } from '@/config/coins';

const STATIC_PAGES: MetadataRoute.Sitemap = [
    {
        url: SITE_URL,
        changeFrequency: 'daily',
        priority: 1,
    },
    {
        url: `${SITE_URL}/terminal`,
        changeFrequency: 'hourly',
        priority: 0.9,
    },
    {
        url: `${SITE_URL}/scorecard`,
        changeFrequency: 'daily',
        priority: 0.7,
    },
    {
        url: `${SITE_URL}/airdrops`,
        changeFrequency: 'hourly',
        priority: 0.8,
    },
    {
        url: `${SITE_URL}/archive`,
        changeFrequency: 'daily',
        priority: 0.7,
    },
    {
        url: `${SITE_URL}/privacy`,
        changeFrequency: 'monthly',
        priority: 0.3,
    },
    {
        url: `${SITE_URL}/terms`,
        changeFrequency: 'monthly',
        priority: 0.3,
    },
    {
        url: `${SITE_URL}/disclaimer`,
        changeFrequency: 'monthly',
        priority: 0.4,
    },
    {
        url: `${SITE_URL}/about`,
        changeFrequency: 'monthly',
        priority: 0.4,
    },
    {
        url: `${SITE_URL}/contact`,
        changeFrequency: 'monthly',
        priority: 0.3,
    },
];

async function buildArticleCoinPages(): Promise<MetadataRoute.Sitemap> {
    // Always index tracked coin terminals (evergreen SEO targets for US/EU)
    const coinSet = new Set<string>(TRACKED_COINS.map((c) => c.toUpperCase()));

    try {
        const coinsWithArticles = await terminalApi.getMasterArticleCoins();
        for (const coin of coinsWithArticles) {
            coinSet.add(coin.toUpperCase());
        }
    } catch (error) {
        console.error('[Sitemap] Failed to fetch coins with articles:', error);
    }

    return Array.from(coinSet).flatMap((coin) => [
        {
            url: `${SITE_URL}/terminal/${coin.toLowerCase()}`,
            changeFrequency: 'hourly' as const,
            priority: 0.85,
        },
        {
            url: `${SITE_URL}/terminal/${coin.toLowerCase()}/alpha`,
            changeFrequency: 'daily' as const,
            priority: 0.8,
        },
    ]);
}

async function buildAirdropPages(): Promise<MetadataRoute.Sitemap> {
    let projects: AirdropProject[] = [];
    try {
        projects = await airdropApi.getProjects();
    } catch (error) {
        console.error('[Sitemap] Failed to fetch airdrop projects:', error);
    }

    const farmPages = projects.map((p) => ({
        url: `${SITE_URL}/airdrops/${p.id}`,
        changeFrequency: 'daily' as const,
        priority: 0.6,
    }));

    // DEC-042: research hub + seoEligible not_recommended only (no under_review)
    const researchHub: MetadataRoute.Sitemap = [
        {
            url: `${SITE_URL}/airdrops/research`,
            changeFrequency: 'daily',
            priority: 0.7,
        },
    ];

    let researchSlugs: Array<{ slug: string; updatedAt: string }> = [];
    try {
        researchSlugs = await airdropApi.getResearchSeoSlugs();
    } catch (error) {
        console.error('[Sitemap] Failed to fetch research slugs:', error);
    }

    const researchPages = researchSlugs.map((s) => ({
        url: `${SITE_URL}/airdrops/research/${s.slug}`,
        lastModified: s.updatedAt ? new Date(s.updatedAt) : undefined,
        changeFrequency: 'weekly' as const,
        priority: 0.55,
    }));

    return [...farmPages, ...researchHub, ...researchPages];
}

async function buildMarketContextPage(): Promise<MetadataRoute.Sitemap> {
    const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
    const entries: MetadataRoute.Sitemap = [
        {
            url: `${SITE_URL}/blog`,
            changeFrequency: 'daily' as const,
            priority: 0.9,
        },
    ];

    try {
        const res = await fetch(`${apiBase}/market/market-context`, {
            next: { revalidate: 3600 },
        });
        if (res.ok) {
            const data = (await res.json()) as {
                available?: boolean;
                snapshot?: { publishedAt?: string | null } | null;
            };
            if (data.available && data.snapshot) {
                // A real content date or nothing: a lastmod that moves on every deploy
                // teaches crawlers to ignore the field entirely.
                const lastMod = data.snapshot.publishedAt
                    ? new Date(data.snapshot.publishedAt)
                    : undefined;
                entries.push({
                    url: `${SITE_URL}/blog/market-context`,
                    lastModified: lastMod,
                    changeFrequency: 'weekly' as const,
                    priority: 0.85,
                });
            }
        }
    } catch (error) {
        console.error('[Sitemap] Failed to fetch market context:', error);
    }

    try {
        const coinsRes = await fetch(`${apiBase}/market/market-context/coins`, {
            next: { revalidate: 3600 },
        });
        if (coinsRes.ok) {
            const data = (await coinsRes.json()) as {
                coins?: Array<{
                    symbol: string;
                    publishedAt?: string | null;
                    updatedAt?: string | null;
                }>;
            };
            for (const c of data.coins ?? []) {
                if (!c.symbol) continue;
                // Same rule as everywhere else in this file: a real content date or
                // nothing. Falling back to `new Date()` claims every coin page changed
                // on the day the sitemap was rendered.
                const stamp = c.updatedAt || c.publishedAt;
                const lastMod = stamp ? new Date(stamp) : undefined;
                entries.push({
                    url: `${SITE_URL}/blog/${c.symbol.toLowerCase()}`,
                    lastModified: lastMod,
                    changeFrequency: 'weekly' as const,
                    priority: 0.8,
                });
            }
        }
    } catch (error) {
        console.error('[Sitemap] Failed to fetch blog coins:', error);
    }

    return entries;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const airdropPages = await buildAirdropPages();
    const coinPages = await buildArticleCoinPages();
    const marketContextPage = await buildMarketContextPage();

    return [...STATIC_PAGES, ...coinPages, ...airdropPages, ...marketContextPage];
}
