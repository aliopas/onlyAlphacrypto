export interface PublicMarketContextSnapshot {
    id: number;
    snapshotKey: string;
    kind: string;
    weekLabel: string | null;
    /** Manual editions only; AI editions leave these null. */
    title: string | null;
    slug: string | null;
    coverImageUrl: string | null;
    seoMeta: {
        metaTitle: string;
        metaDescription: string;
        seoKeywords: string[];
    } | null;
    status: 'published';
    marketDataVersion: string | null;
    generatorVersion: string;
    generatedAt: string | null;
    publishedAt: string | null;
    updatedAt: string | null;
}

export interface PublicMarketContextResponse {
    available: boolean;
    snapshot: PublicMarketContextSnapshot | null;
}
