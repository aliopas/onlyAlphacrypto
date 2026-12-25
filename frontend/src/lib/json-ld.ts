export function sanitizeForJsonLd(value: string | null | undefined): string {
    if (!value) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/**
 * Serialise a JSON-LD object for a <script type="application/ld+json"> body.
 *
 * JSON.stringify already escapes quotes and backslashes, so values stay literal text —
 * no HTML entities inside the JSON. The only thing it does not neutralise is "<", which
 * could close the script tag, so that one character is escaped after stringify, where
 * "\u003c" still parses back to "<" for the crawler.
 */
export function toJsonLdScript(value: unknown): string {
    return JSON.stringify(value).replace(/</g, '\\u003c');
}
