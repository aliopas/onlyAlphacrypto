'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
    { href: '/terminal', label: 'Terminal', test: (p: string) => p.startsWith('/terminal') },
    {
        href: '/blog/market-context',
        label: 'Market Context',
        test: (p: string) => p.startsWith('/blog/market-context'),
    },
    {
        href: '/blog',
        label: 'Insights',
        test: (p: string) => (p === '/blog' || p.startsWith('/blog/')) && !p.startsWith('/blog/market-context'),
    },
    { href: '/terminal#coverage', label: 'Coverage', test: () => false },
];

export function TerminalNav() {
    const pathname = usePathname() ?? '';

    return (
        <header className="sticky top-0 z-40 border-b border-[#171717] bg-[#050505]/90 backdrop-blur-md">
            <div className="mx-auto flex h-14 w-full max-w-[1246px] items-center justify-between gap-4 px-4 sm:px-6 md:h-[68px] lg:px-8">
                <div className="flex min-w-0 items-center gap-6 md:gap-9">
                    <Link href="/terminal" className="flex items-center gap-2.5" aria-label="OnlyAlpha Terminal">
                        <span className="grid h-[26px] w-[26px] place-items-center rounded-md border border-[#2a2a2a] bg-[#0b0b0b] font-mono text-[10px] font-semibold tracking-tight">
                            <span>
                                <span className="text-white">0</span>
                                <span className="text-[#10b981]">A</span>
                            </span>
                        </span>
                        <span className="text-[14.5px] font-semibold tracking-[-0.01em] text-white">OnlyAlpha</span>
                    </Link>

                    <nav aria-label="Sections" className="hidden items-center gap-6 md:flex">
                        {LINKS.map((link) => {
                            const active = link.test(pathname);
                            return (
                                <Link
                                    key={link.href}
                                    href={link.href}
                                    aria-current={active ? 'page' : undefined}
                                    className={`relative py-1 text-[13px] transition-colors ${
                                        active ? 'text-white' : 'text-[#8a8a8a] hover:text-white'
                                    }`}
                                >
                                    {link.label}
                                    {active && (
                                        <span className="absolute -bottom-[1px] left-0 h-[2px] w-full bg-[#10b981]" />
                                    )}
                                </Link>
                            );
                        })}
                    </nav>
                </div>

                <Link
                    href="/archive"
                    className="shrink-0 rounded border border-[#2a2a2a] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#9a9a9a] transition-colors hover:border-[#444] hover:text-white"
                >
                    Archive
                </Link>
            </div>
        </header>
    );
}
