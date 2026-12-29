import { TerminalNav } from './TerminalNav';
import { TerminalFooter } from './TerminalFooter';

/** Document shell for the terminal: its own header, full-width reading column, footer. */
export function TerminalShell({ children }: { children: React.ReactNode }) {
    return (
        <div className="flex min-h-screen flex-col bg-[#050505]">
            <TerminalNav />
            <main className="mx-auto w-full max-w-[1246px] flex-1 px-4 pb-4 sm:px-6 lg:px-8">{children}</main>
            <TerminalFooter />
        </div>
    );
}
