'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Sidebar } from '@/features/shared/components/Sidebar';
import { TickerBar } from '@/features/shared/components/TickerBar';

interface AppChromeProps {
    children: React.ReactNode;
}

function isEditorialPath(pathname: string): boolean {
    return pathname === '/blog' || pathname.startsWith('/blog/');
}

/**
 * The reading routes: home and terminal carry their own header and footer, so
 * they drop the ops sidebar and scroll like a document instead of a fixed panel.
 */
function isTerminalPath(pathname: string): boolean {
    return pathname === '/terminal' || pathname.startsWith('/terminal/');
}

function isReadingPath(pathname: string): boolean {
    return pathname === '/' || isTerminalPath(pathname) || pathname === '/scorecard';
}

/**
 * Ops chrome (Sidebar + Ticker) for platform routes.
 * Insights uses a full-document reading shell — no app panel scroll trap.
 */
export function AppChrome({ children }: AppChromeProps) {
    const pathname = usePathname() ?? '';
    const editorial = isEditorialPath(pathname);
    const terminal = isReadingPath(pathname);

    useEffect(() => {
        const root = document.documentElement;
        const body = document.body;
        root.classList.toggle('editorial-mode', editorial);
        body.classList.toggle('editorial-mode', editorial);
        root.classList.toggle('document-mode', terminal);
        body.classList.toggle('document-mode', terminal);
        return () => {
            root.classList.remove('editorial-mode');
            body.classList.remove('editorial-mode');
            root.classList.remove('document-mode');
            body.classList.remove('document-mode');
        };
    }, [editorial, terminal]);

    if (terminal) {
        return (
            <>
                <main className="flex-1 min-w-0 bg-[#050505] pb-[72px] md:pb-0">
                    <TickerBar />
                    {children}
                </main>
                {/* Phones keep the app's bottom navigation; the terminal header replaces the desktop rail. */}
                <div className="md:hidden">
                    <Sidebar />
                </div>
            </>
        );
    }

    if (editorial) {
        return (
            <div className="editorial-shell w-full min-h-screen flex flex-col bg-[#070706]">
                {children}
            </div>
        );
    }

    return (
        <>
            <Sidebar />
            <main className="flex-1 flex flex-col h-full min-w-0 bg-black pb-[72px] md:pb-0">
                <TickerBar />
                {children}
            </main>
        </>
    );
}
