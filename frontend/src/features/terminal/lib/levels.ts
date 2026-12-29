import { formatSpotPrice } from './format';

export type KeyLevels = {
    target: string | null;
    invalidation: string | null;
    resistance: string | null;
    support: string | null;
};

const NUMBER = /\d[\d,]*(?:\.\d+)?/g;

function toPrice(raw: string | undefined): string | null {
    if (!raw) return null;
    const value = Number(raw.replace(/,/g, ''));
    if (!Number.isFinite(value) || value <= 0) return null;
    // Levels are printed as the analysis states them: two decimals above 1, so
    // support at 1.00 does not collapse to "1".
    if (value >= 1) return value.toFixed(2);
    return formatSpotPrice(value);
}

function single(text: string, pattern: RegExp): string | null {
    const match = pattern.exec(text);
    return toPrice(match?.[1]);
}

function range(text: string, pattern: RegExp): string | null {
    const match = pattern.exec(text);
    if (!match) return null;
    const numbers = (match[1].match(NUMBER) ?? []).map(toPrice).filter((n): n is string => n !== null);
    if (numbers.length === 0) return null;
    if (numbers.length === 1) return numbers[0];
    return `${numbers[0]}–${numbers[numbers.length - 1]}`;
}

/**
 * Target and invalidation only appear in the prose; resistance and support are
 * printed as a clean list in technicalLevels.
 */
export function parseKeyLevels(
    technicalLevels?: string | null,
    strategicImpact?: string | null
): KeyLevels {
    const levels = technicalLevels ?? '';
    const narrative = strategicImpact ?? '';
    return {
        target: single(narrative, /target\s+(?:around|near|of|at)?\s*\$?\s*(\d[\d,]*(?:\.\d+)?)/i),
        invalidation: single(
            narrative,
            /invalidat\w*\s+(?:near|around|at|above|below)?\s*\$?\s*(\d[\d,]*(?:\.\d+)?)/i
        ),
        resistance: range(levels, /resistance\s*:?\s*([\d][\d,.\s–-]*)/i),
        support: range(levels, /support\s*:?\s*([\d][\d,.\s–-]*)/i),
    };
}
