import { cn } from "../../lib/cn";

interface LevelChipProps {
    level: number;
    className?: string;
}

/** A level as a small gold number, tucked against an avatar. Quiet:
 *  it's a detail of the picture, not a label beside it. */
const LevelChip = ({ level, className }: LevelChipProps) => (
    <span
        className={cn(
            "inline-grid h-4 min-w-4 place-items-center rounded-full bg-accent-fill px-1 font-mono text-[9.5px] leading-none font-bold text-accent-ink tabular-nums ring-2 ring-surface",
            className
        )}
        aria-label={`Level ${level}`}
    >
        <span aria-hidden>{level}</span>
    </span>
);

export default LevelChip;
