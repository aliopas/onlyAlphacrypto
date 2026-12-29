/**
 * The OnlyAlpha mark, drawn the same way as the favicon (app/icon.tsx): the
 * "OA" letters in white with the small "c" in brand cyan, on a near-black tile.
 * Every place that shows the brand (top bar, footer, byline) uses this, so the
 * logo and the browser tab can never drift apart again.
 */
interface BrandMarkProps {
    size?: number;
    className?: string;
    /** Slightly stronger tile border for use on the near-black page background. */
    outlined?: boolean;
}

export function BrandMark({ size = 26, className = '', outlined = true }: BrandMarkProps) {
    const letters = Math.round(size * 0.5);
    const suffix = Math.max(6, Math.round(size * 0.26));

    return (
        <span
            aria-hidden
            className={`grid shrink-0 place-items-center rounded-[6px] bg-[#0A0A0A] ${
                outlined ? 'border border-[#2a2a2a]' : ''
            } ${className}`}
            style={{ width: size, height: size }}
        >
            <span
                className="flex items-end font-mono font-bold leading-none text-white"
                style={{ fontSize: letters }}
            >
                OA
                <span
                    className="font-normal text-[#00e5ff]"
                    style={{ fontSize: suffix, lineHeight: 1, marginLeft: 1 }}
                >
                    c
                </span>
            </span>
        </span>
    );
}
