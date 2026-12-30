import { apiClient } from '@/features/shared/api/client';
import type { ScorecardData } from './types';

/**
 * The scorecard is small and read once per render. A failed or missing response
 * is not an error state for the reader: the page says "nothing written down
 * yet" instead of breaking.
 */
export async function getScorecard(): Promise<ScorecardData | null> {
    try {
        const { data } = await apiClient.get<ScorecardData>('/scorecard');
        return data ?? null;
    } catch {
        return null;
    }
}
