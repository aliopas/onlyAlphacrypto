const HOLD_MODE = process.env.NEXT_PUBLIC_HOLD_MODE === 'true';

export function TerminalFooter() {
    return (
        <footer className="mt-16 border-t border-[#171717]">
            <div className="mx-auto flex w-full max-w-[1246px] flex-col gap-3 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
                <div className="flex items-center gap-2.5">
                    <span className="grid h-[22px] w-[22px] place-items-center rounded border border-[#2a2a2a] font-mono text-[8px]">
                        <span>
                            <span className="text-white">0</span>
                            <span className="text-[#10b981]">A</span>
                        </span>
                    </span>
                    <span className="text-[12px] text-[#6a6a6a]">OnlyAlpha · Not financial advice</span>
                </div>
                {HOLD_MODE && (
                    <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#6a6a6a]">
                        <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#10b981]" />
                        Automation paused · Hold mode · Manual editions only
                    </div>
                )}
            </div>
        </footer>
    );
}
