'use client';

import { useTerminalPrice } from './PriceProvider';
import { withLiveSpotPrice } from '../../lib/format';

/** Article prose whose spot-price figure follows the live price on the chart. */
export function LiveText({
    text,
    className,
    as = 'p',
}: {
    text: string;
    className?: string;
    as?: 'p' | 'span';
}) {
    const { price } = useTerminalPrice();
    const content = withLiveSpotPrice(text, price);
    if (as === 'span') return <span className={className}>{content}</span>;
    return <p className={className}>{content}</p>;
}
