'use client';

import { useEffect, useState } from 'react';
import { TocItem } from '../../lib/article';

function useActiveSection(items: TocItem[]): string {
    const [active, setActive] = useState(items[0]?.id ?? '');

    useEffect(() => {
        const nodes = items
            .map((item) => document.getElementById(item.id))
            .filter((node): node is HTMLElement => node !== null);
        if (nodes.length === 0) return;

        const observer = new IntersectionObserver(
            (entries) => {
                const visible = entries
                    .filter((entry) => entry.isIntersecting)
                    .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
                if (visible[0]) setActive(visible[0].target.id);
            },
            { rootMargin: '-18% 0px -68% 0px', threshold: 0 }
        );
        nodes.forEach((node) => observer.observe(node));
        return () => observer.disconnect();
    }, [items]);

    return active;
}

function jump(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/** Phone: the rail becomes a pinned strip of numbered chips under the header. */
export function TerminalContentsStrip({ items }: { items: TocItem[] }) {
    const active = useActiveSection(items);

    return (
        <div className="sticky top-14 z-30 -mx-4 border-y border-[#1a1a1a] bg-[#050505]/95 px-4 backdrop-blur-md sm:-mx-6 sm:px-6 lg:hidden">
            <div className="scrollbar-hidden flex items-center gap-2 overflow-x-auto py-2.5">
                {items.map((item) => {
                    const isActive = item.id === active;
                    return (
                        <button
                            key={item.id}
                            type="button"
                            onClick={() => jump(item.id)}
                            aria-current={isActive ? 'true' : undefined}
                            className={`shrink-0 rounded-full border px-3 py-1 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors ${
                                isActive
                                    ? 'border-[#10b981] bg-[#10b981]/10 text-[#10b981]'
                                    : 'border-[#242424] text-[#8a8a8a]'
                            }`}
                        >
                            {item.num} {item.short}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

/** Desktop: a sticky rail to the right of the reading column. */
export function TerminalContentsRail({ items }: { items: TocItem[] }) {
    const active = useActiveSection(items);

    return (
        <nav aria-label="Contents" className="sticky top-[96px] hidden w-[212px] shrink-0 self-start lg:block">
            <p className="mb-4 font-mono text-[10px] uppercase tracking-[0.22em] text-[#5c5c5c]">Contents</p>
            <ul>
                {items.map((item) => {
                    const isActive = item.id === active;
                    return (
                        <li key={item.id}>
                            <button
                                type="button"
                                onClick={() => jump(item.id)}
                                aria-current={isActive ? 'true' : undefined}
                                className={`flex w-full items-baseline gap-3 border-l-2 py-2 pl-3 text-left text-[13px] transition-colors ${
                                    isActive
                                        ? 'border-[#10b981] text-white'
                                        : 'border-transparent text-[#7d7d7d] hover:text-[#cfcfcf]'
                                }`}
                            >
                                <span
                                    className={`font-mono text-[11px] ${
                                        isActive ? 'text-[#10b981]' : 'text-[#4d4d4d]'
                                    }`}
                                >
                                    {item.num}
                                </span>
                                <span>{item.label}</span>
                            </button>
                        </li>
                    );
                })}
            </ul>
            <div className="mt-6 border-t border-[#1c1c1c] pt-4">
                <button
                    type="button"
                    onClick={() => jump('stream')}
                    className="text-[12px] text-[#6f6f6f] transition-colors hover:text-[#10b981]"
                >
                    The stream →
                </button>
            </div>
        </nav>
    );
}
