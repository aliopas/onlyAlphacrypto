import { KeyLevels as Levels } from '../../lib/levels';

const CELLS: Array<{ key: keyof Levels; label: string; tone: string }> = [
    { key: 'target', label: 'Target', tone: 'text-[#e8e8e8]' },
    { key: 'invalidation', label: 'Invalidation', tone: 'text-[#ef4444]' },
    { key: 'resistance', label: 'Resistance', tone: 'text-[#e8e8e8]' },
    { key: 'support', label: 'Support', tone: 'text-[#10b981]' },
];

export function KeyLevels({ levels }: { levels: Levels }) {
    const cells = CELLS.filter((cell) => levels[cell.key]);
    if (cells.length === 0) return null;

    return (
        <div
            className="mt-6 grid overflow-hidden rounded-lg border border-[#232323]"
            style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))` }}
        >
            {cells.map((cell, index) => (
                <div
                    key={cell.key}
                    className={`px-3 py-4 sm:px-5 ${index > 0 ? 'border-l border-[#1f1f1f]' : ''}`}
                >
                    <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#5c5c5c] sm:text-[10px]">
                        {cell.label}
                    </div>
                    <div className={`mt-2.5 font-mono text-[13px] sm:text-[15px] ${cell.tone}`}>
                        {levels[cell.key]}
                    </div>
                </div>
            ))}
        </div>
    );
}
