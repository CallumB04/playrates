import type { AdminWelcome, JoinStep } from "@playrates/shared";
import { figureClass } from "../../../components/ui/figureClass";
import { cn } from "../../../lib/cn";
import { formatCount } from "../../../lib/format";
import { sliderProps, usePlotCursor } from "../components/usePlotCursor";
import { share } from "../lib/adminFormat";

const NAMES: Record<JoinStep, string> = {
    joined: "Joined",
    confirmed: "Email",
    username: "Username",
    you: "Profile",
    privacy: "Privacy",
    games: "Games",
    rate: "Ratings",
    tour: "Tour",
    done: "First game",
};

const HEIGHT = 190;
const TOP = 26;

interface JourneyPoint {
    step: JoinStep;
    passed: number;
    /** What happened there, in words: "25 completed, 7 skipped, 4 stopped
     *  here". */
    words: string;
}

/** Each step with how many got past it, and how. */
export const journeyPoints = (steps: AdminWelcome["steps"]): JourneyPoint[] =>
    steps.map((s, i) => {
        const passed = s.passed ?? s.reached;
        const skipped = s.passedSkipping ?? 0;
        const nothing = s.nothingToAsk ?? 0;
        const importing = s.byImport ?? 0;
        const did = passed - skipped - nothing - importing;
        const before = steps[i - 1];
        const lost = before ? (before.passed ?? before.reached) - passed : 0;
        const part = (n: number, words: string) =>
            n > 0 ? [`${formatCount(n)} ${words}`] : [];
        const words = {
            joined: [`${formatCount(passed)} signed up`],
            done: [
                `${formatCount(did)} finished and logged a game`,
                ...part(importing, "logged by importing"),
                ...part(lost, "got here without logging one"),
            ],
        }[s.step as string] ?? [
            `${formatCount(did)} completed`,
            ...part(skipped, "skipped"),
            ...part(nothing, "with nothing to do"),
            ...part(importing, "importing from Steam"),
            ...part(lost, "stopped here"),
        ];
        return { step: s.step, passed, words: words.join(", ") };
    });

/** The share of new members still going after each step, from signing up to
 *  a first game. Pointing at a step says how people got past it. */
const JourneyPlot = ({
    steps,
    joined,
}: {
    steps: AdminWelcome["steps"];
    joined: number;
}) => {
    const points = journeyPoints(steps);
    const count = points.length;
    const cursor = usePlotCursor<HTMLDivElement>(count);
    // Each point sits in the middle of its column, over its name.
    const x = (i: number) => ((i + 0.5) / count) * 100;
    const y = (passed: number) =>
        HEIGHT - (joined > 0 ? passed / joined : 0) * (HEIGHT - TOP);
    const at = points[cursor.index]!;
    const line = points.map((p, i) => `${x(i)},${y(p.passed)}`).join(" L");

    return (
        <div className="flex min-w-0 flex-col gap-4">
            <div className="flex items-start justify-between gap-4">
                <p aria-hidden className="min-w-0 max-sm:min-h-18 sm:min-h-12">
                    <span className="block text-body-sm font-semibold text-content">
                        {NAMES[at.step]}, {share(at.passed, joined)}
                    </span>
                    <span className="block text-body-sm text-content-secondary">
                        {at.words}
                    </span>
                </p>
                <p className="shrink-0 text-right">
                    <span className={cn(figureClass("lg"), "block")}>
                        {formatCount(joined)}
                    </span>
                    <span className="text-label text-content-muted">
                        {joined === 1 ? "sign-up" : "sign-ups"}
                    </span>
                </p>
            </div>
            <div
                ref={cursor.ref}
                {...sliderProps(
                    "New members still going after each step",
                    cursor.index,
                    count,
                    `${NAMES[at.step]}, ${share(at.passed, joined)}: ${at.words}`
                )}
                {...cursor.handlers}
                className="cursor-crosshair touch-pan-y rounded-xs focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
            >
                <div className="relative" style={{ height: HEIGHT }}>
                    <svg
                        viewBox={`0 0 100 ${HEIGHT}`}
                        preserveAspectRatio="none"
                        aria-hidden
                        className="absolute inset-0 size-full"
                    >
                        <path
                            d={`M${x(0)},${HEIGHT} L${line} L${x(count - 1)},${HEIGHT} Z`}
                            fill="var(--color-brand)"
                            fillOpacity={0.1}
                        />
                        <path
                            d={`M${line}`}
                            fill="none"
                            stroke="var(--color-brand)"
                            strokeWidth={2.5}
                            strokeLinejoin="round"
                            strokeLinecap="round"
                            vectorEffect="non-scaling-stroke"
                        />
                        <line
                            x1={0}
                            x2={100}
                            y1={HEIGHT - 0.5}
                            y2={HEIGHT - 0.5}
                            stroke="var(--color-subtle)"
                            vectorEffect="non-scaling-stroke"
                        />
                    </svg>
                    <span
                        aria-hidden
                        className="pointer-events-none absolute bottom-0 w-px bg-strong"
                        style={{
                            left: `${x(cursor.index)}%`,
                            top: y(at.passed),
                        }}
                    />
                    {points.map((p, i) => (
                        <span
                            key={p.step}
                            aria-hidden
                            className="pointer-events-none absolute"
                            style={{ left: `${x(i)}%`, top: y(p.passed) }}
                        >
                            <span
                                className={cn(
                                    "absolute -translate-1/2 rounded-full bg-brand ring-2 ring-surface-raised",
                                    i === cursor.index ? "size-3.5" : "size-2.5"
                                )}
                            />
                            <span className="absolute bottom-2.5 -translate-x-1/2 font-mono text-label-sm text-content tabular-nums max-sm:hidden">
                                {share(p.passed, joined)}
                            </span>
                        </span>
                    ))}
                </div>
                {/* Slanted on a phone, where nine names side by side run
                    into each other. */}
                <div
                    aria-hidden
                    className="mt-2.5 grid text-label-sm max-sm:h-14"
                    style={{
                        gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))`,
                    }}
                >
                    {points.map((p, i) => (
                        <span
                            key={p.step}
                            className={cn(
                                "relative sm:text-center",
                                i === cursor.index
                                    ? "font-medium text-content"
                                    : "text-content-muted"
                            )}
                        >
                            <span className="whitespace-nowrap max-sm:absolute max-sm:top-0 max-sm:right-1/2 max-sm:origin-top-right max-sm:-rotate-45">
                                {NAMES[p.step]}
                            </span>
                        </span>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default JourneyPlot;
