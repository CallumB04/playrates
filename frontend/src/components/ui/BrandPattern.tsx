import { useId } from "react";
import { cn } from "../../lib/cn";

/* The brand kit's pattern: the logo, a quarter turn further on at each
   step, so it comes round again every four. */
const CELL = 240;
const ROUND = 4;
/** The ones drawn in full, white and gold. The rest are tones of the ground. */
const LIT = {
    full: ["1,3", "3,1"],
    // In one row of the four, for a backdrop: lower down is the title.
    top: ["3,1"],
    none: [],
} satisfies Record<string, string[]>;

const MARKS = Array.from({ length: ROUND * ROUND }, (_, i) => {
    const column = i % ROUND;
    const row = Math.floor(i / ROUND);
    return {
        key: `${column},${row}`,
        turns: (column + row) % ROUND,
        x: (column + 0.5) * CELL,
        y: (row + 0.5) * CELL,
    };
});

interface BrandPatternProps {
    /** The width of one logo and the room round it, in px. */
    cell?: number;
    /** Which are drawn in full. None, behind small words. */
    lit?: keyof typeof LIT;
    /** The ground and its tones: brand-ground, or brand-ground-gold. */
    className?: string;
}

/**
 * The logo repeated behind something of PlayRates' own, as a game's art is
 * behind something of its. It fills its box.
 */
const BrandPattern = ({
    cell = 96,
    lit = "full",
    className = "brand-ground",
}: BrandPatternProps) => {
    const id = useId();
    return (
        <svg
            aria-hidden
            className={cn("absolute inset-0 size-full", className)}
        >
            <pattern
                id={id}
                width={CELL * ROUND}
                height={CELL * ROUND}
                patternUnits="userSpaceOnUse"
                patternTransform={`scale(${cell / CELL})`}
            >
                {MARKS.map(({ key, turns, x, y }) => (
                    <use
                        key={key}
                        href="#logo-mark"
                        className={
                            (LIT[lit] as string[]).includes(key)
                                ? "brand-mark-lit"
                                : turns % 2
                                  ? "brand-mark-light"
                                  : "brand-mark-deep"
                        }
                        // Turned about its middle, not its dot.
                        transform={`translate(${x} ${y}) rotate(${turns * 90}) scale(0.787) translate(-98 -119)`}
                    />
                ))}
            </pattern>
            <rect width="100%" height="100%" fill={`url(#${id})`} />
        </svg>
    );
};

export default BrandPattern;
