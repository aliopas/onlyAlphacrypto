export type TocItem = { id: string; num: string; label: string; short: string };

export type ArticleParagraph = { label: string | null; text: string };

const LABEL = /^([A-Z][A-Za-z-]{1,20}(?:[ -][A-Za-z-]{1,20})?)\s*:\s*/;

export function splitSentences(text: string): string[] {
    return text
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter(Boolean);
}

/** The lead paragraph carries the opening of the market context; section 02 keeps the rest. */
export function splitLead(marketContext: string | null | undefined): { lead: string; rest: string } {
    const text = (marketContext ?? '').trim();
    if (!text) return { lead: '', rest: '' };
    const sentences = splitSentences(text);
    if (sentences.length <= 2) return { lead: text, rest: '' };
    return { lead: sentences.slice(0, 2).join(' '), rest: sentences.slice(2).join(' ') };
}

/**
 * Splits prose into paragraphs at "Label:" boundaries and pulls the label out,
 * so "Short-Term: Bearish..." reads as a bold lead-in like the approved layout.
 */
export function labelParagraphs(text: string | null | undefined): ArticleParagraph[] {
    const source = (text ?? '').trim();
    if (!source) return [];
    const paragraphs: ArticleParagraph[] = [];
    for (const sentence of splitSentences(source)) {
        const match = LABEL.exec(sentence);
        if (match) {
            paragraphs.push({ label: match[1], text: sentence.slice(match[0].length).trim() });
        } else if (paragraphs.length === 0) {
            paragraphs.push({ label: null, text: sentence });
        } else {
            const last = paragraphs[paragraphs.length - 1];
            last.text = `${last.text} ${sentence}`.trim();
        }
    }
    return paragraphs;
}

export function readTimeMinutes(...texts: Array<string | null | undefined>): number {
    const words = texts
        .filter(Boolean)
        .join(' ')
        .split(/\s+/)
        .filter(Boolean).length;
    return Math.max(1, Math.round(words / 200));
}

/** Radar rows carry the symbol in coinSymbol; older rows use coin. */
export function signalCoin(signal: { coin?: string | null; coinSymbol?: string | null } | null | undefined): string {
    return (signal?.coin ?? signal?.coinSymbol ?? '').toUpperCase();
}
