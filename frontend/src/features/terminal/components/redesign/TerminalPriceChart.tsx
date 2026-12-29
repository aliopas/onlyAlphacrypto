'use client';

import { useEffect, useRef } from 'react';
import { useTerminalPrice } from './PriceProvider';
import { formatChangePct, formatSpotPrice } from '../../lib/format';

const UP = '#10b981';
const DOWN = '#ef4444';

type ChartApi = {
    addCandlestickSeries: (options: Record<string, unknown>) => unknown;
    applyOptions: (options: Record<string, unknown>) => void;
    timeScale: () => { fitContent: () => void };
    remove: () => void;
};
type SeriesApi = {
    setData: (data: Array<{ time: number; open: number; high: number; low: number; close: number }>) => void;
    createPriceLine: (options: Record<string, unknown>) => unknown;
    removePriceLine: (line: unknown) => void;
};

export function TerminalPriceChart({ coin }: { coin: string }) {
    const { price, changePct, candles, source } = useTerminalPrice();
    const holderRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<ChartApi | null>(null);
    const seriesRef = useRef<SeriesApi | null>(null);
    const lineRef = useRef<unknown>(null);

    useEffect(() => {
        let cancelled = false;
        let observer: ResizeObserver | null = null;

        (async () => {
            const lw = await import('lightweight-charts');
            if (cancelled || !holderRef.current) return;
            const createChart = lw.createChart as unknown as (
                el: HTMLElement,
                options: Record<string, unknown>
            ) => ChartApi;
            const ColorType = lw.ColorType as { Solid: string };
            const LineStyle = lw.LineStyle as unknown as { Dashed: number };
            const el = holderRef.current;

            const chart = createChart(el, {
                layout: {
                    background: { type: ColorType.Solid, color: 'transparent' },
                    textColor: '#5f5f5f',
                    fontFamily: '"JetBrains Mono", monospace',
                    fontSize: 10,
                },
                grid: { vertLines: { color: '#141414' }, horzLines: { color: '#141414' } },
                rightPriceScale: { borderColor: '#1d1d1d', scaleMargins: { top: 0.18, bottom: 0.12 } },
                timeScale: { borderColor: '#1d1d1d', timeVisible: false, secondsVisible: false, fixLeftEdge: true, fixRightEdge: true },
                crosshair: { mode: 0 },
                handleScale: false,
                handleScroll: false,
                width: el.clientWidth,
                height: el.clientHeight,
            });

            const series = chart.addCandlestickSeries({
                upColor: UP,
                downColor: DOWN,
                borderVisible: false,
                wickUpColor: UP,
                wickDownColor: DOWN,
                priceLineVisible: false,
                lastValueVisible: true,
            }) as unknown as SeriesApi;

            chartRef.current = chart;
            seriesRef.current = series;
            (seriesRef.current as unknown as { __dashed: number }).__dashed = LineStyle.Dashed;

            observer = new ResizeObserver(() => {
                if (!holderRef.current) return;
                const w = holderRef.current.clientWidth;
                const h = holderRef.current.clientHeight;
                if (w > 0 && h > 0) chart.applyOptions({ width: w, height: h });
            });
            observer.observe(el);
        })();

        return () => {
            cancelled = true;
            if (observer) observer.disconnect();
            if (chartRef.current) chartRef.current.remove();
            chartRef.current = null;
            seriesRef.current = null;
            lineRef.current = null;
        };
    }, [coin]);

    // Candles: fewer of them on a phone so each one stays readable.
    useEffect(() => {
        const series = seriesRef.current;
        const chart = chartRef.current;
        if (!series || !chart || candles.length === 0) return;
        const width = holderRef.current?.clientWidth ?? 0;
        const visible = width > 0 && width < 520 ? candles.slice(-28) : candles;
        series.setData(visible);
        chart.timeScale().fitContent();
    }, [candles]);

    // Current-price line, driven by the same number as the header.
    useEffect(() => {
        const series = seriesRef.current;
        if (!series || price == null || price <= 0) return;
        if (lineRef.current) {
            series.removePriceLine(lineRef.current);
            lineRef.current = null;
        }
        lineRef.current = series.createPriceLine({
            price,
            color: UP,
            lineWidth: 1,
            lineStyle: 2,
            axisLabelVisible: true,
            title: '',
        });
    }, [price, candles]);

    const display = formatSpotPrice(price);
    const change = formatChangePct(changePct);
    const up = (changePct ?? 0) >= 0;
    const sourceLabel = source === 'binance' ? 'Binance' : source === 'dex' ? 'DEX' : 'Unavailable';
    const days = candles.length > 0 ? Math.max(1, Math.round(candles.length / 24)) : null;

    return (
        <figure
            id="price-chart"
            className="my-8 overflow-hidden rounded-lg border border-[#232323] bg-[#080808]"
        >
            <figcaption className="flex items-start justify-between gap-4 border-b border-[#1c1c1c] px-4 py-3">
                <div className="min-w-0">
                    <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#6a6a6a]">
                        {coin.toUpperCase()}/USDT <span className="text-[#3d3d3d]">·</span> {sourceLabel}
                    </div>
                    <div className="mt-1 flex items-baseline gap-2.5">
                        <span className="font-mono text-[22px] font-semibold leading-none text-white sm:text-[26px]">
                            {display}
                        </span>
                        <span className={`font-mono text-[11px] ${up ? 'text-[#10b981]' : 'text-[#ef4444]'}`}>
                            {change}
                        </span>
                    </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5 pt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[#10b981]">
                    <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-[#10b981]" />
                    Live
                </div>
            </figcaption>
            <div className="relative h-[260px] w-full sm:h-[320px]" ref={holderRef}>
                {candles.length === 0 && (
                    <div className="absolute inset-0 flex items-center justify-center font-mono text-[11px] text-[#4a4a4a]">
                        Loading chart…
                    </div>
                )}
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-[#1c1c1c] px-4 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#4c4c4c]">
                <span>
                    {coin.toUpperCase()}/USDT · {days ? `${days} days · ` : ''}1h candles
                </span>
                <span>{source === 'binance' ? 'Binance spot' : source === 'dex' ? 'DEX price' : 'No source'}</span>
            </div>
        </figure>
    );
}
