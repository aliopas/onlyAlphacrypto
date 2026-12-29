/**
 * One place for every spot-price number the terminal prints.
 * The chart header and the article text both go through here, so a coin can
 * never show two different prices on the same page.
 */

export function trimZeros(value: string): string {
    return value.includes('.') ? value.replace(/0+$/, '').replace(/\.$/, '') : value;
}

/** Same precision ladder the backend uses for /chart/klines, without padding zeros. */
export function formatSpotPrice(value: number | null | undefined): string {
    if (value == null || !Number.isFinite(value) || value <= 0) return '—';
    if (value < 0.001) return trimZeros(value.toPrecision(4));
    if (value < 1) return trimZeros(value.toFixed(6));
    if (value < 100) return trimZeros(value.toFixed(4));
    return trimZeros(value.toFixed(2));
}

export function formatChangePct(value: number | null | undefined): string {
    if (value == null || !Number.isFinite(value)) return '—';
    return `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;
}

/** A phrase that states where the price is right now. */
const SPOT_PHRASE =
    /(?:trades|trading|trade|sits|sitting|is trading|is sitting|is now|hovers|hovering|priced|is priced|stands)\s+(?:near|around|at|about|just above|just below|just under|just over|roughly)?\s*\$?\s*([0-9][0-9,]*(?:\.[0-9]+)?)/i;

/** Sentences about levels are left alone: those numbers are the analysis, not the spot price. */
const LEVEL_WORD =
    /\b(resistance|support|target|invalidation|stop[- ]?loss|entry|levels?|range|breakout|breakdown|upside|downside)\b/i;

function rewriteSentence(sentence: string, livePrice: number): string {
    if (LEVEL_WORD.test(sentence)) return sentence;
    const match = SPOT_PHRASE.exec(sentence);
    if (!match) return sentence;
    const quoted = Number(match[1].replace(/,/g, ''));
    if (!Number.isFinite(quoted) || quoted <= 0) return sentence;
    // Only rewrite a figure that is plausibly the same coin's spot price, so an
    // unrelated dollar amount (a hack size, a market cap) is never touched.
    if (Math.abs(quoted - livePrice) / livePrice > 0.5) return sentence;
    const start = match.index + match[0].lastIndexOf(match[1]);
    return sentence.slice(0, start) + formatSpotPrice(livePrice) + sentence.slice(start + match[1].length);
}

/**
 * Rewrites the spot-price figure inside generated prose to the live price the
 * chart is showing. Works paragraph by paragraph so line breaks survive.
 */
export function withLiveSpotPrice(text: string, livePrice: number | null | undefined): string {
    if (!text) return text;
    if (livePrice == null || !Number.isFinite(livePrice) || livePrice <= 0) return text;
    return text
        .split(/\n\s*\n/)
        .map((paragraph) =>
            paragraph
                .split(/(?<=[.!?])\s+/)
                .map((sentence) => rewriteSentence(sentence, livePrice))
                .join(' ')
        )
        .join('\n\n');
}
