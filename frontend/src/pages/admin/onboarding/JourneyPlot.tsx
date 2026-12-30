import { useState } from "react";
import { cn } from "../../../lib/cn";
import { sliderProps, usePlotCursor } from "../components/usePlotCursor";
import { share } from "../lib/adminFormat";
import type { JourneyPoint } from "../lib/journeyPoints";

/** On its own page, and as one card among others. */
const HEIGHT = { full: 200, brief: 132 };
const TOP = 28;

/** What happened at one step, over its point. Turned inwards at either end,
 *  so it never leaves the card. */
const Tip = ({
    point,
    joined,
    side,
    above,
}: {
    point: JourneyPoint;
    joined: number;
    side: "start" | "middle" | "end";
    /** For a point near the foot of the plot, with no room under it. */
    above: boolean;
}) => (
    <span
        className={cn(
            "absolute z-10 block w-max max-w-60 rounded-sm border border-strong bg-surface-overlay px-3 py-2.5 shadow-lifted",
            above ? "bottom-9" : "top-4",
            side === "start" && "-left-3",
            side === "middle" && "-translate-x-1/2",
            side === "end" && "-right-3"
        )}
    >
        <span className="flex items-baseline justify-between gap-5">
            <span className="text-body-sm font-semibold text-content">
                {point.name}
            </span>
            <span className="font-mono text-body-sm font-semibold text-brand-text">
                {share(point.passed, joined)}
            </span>
        </span>
        {point.parts.map((part) => (
            <span
                key={part}
                className="mt-1 block text-label text-content-secondary"
            >
                {part}
            </span>
        ))}
    </span>
);

/** The same steps down a phone's screen, where they don't fit side by side. */
const Steps = ({
    points,
    joined,
    brief,
}: {
    points: JourneyPoint[];
    joined: number;
    brief: boolean;
}) => (
    <ol className="flex flex-col gap-4 sm:hidden">
        {points.map((p) => (
            <li key={p.name}>
                <span className="flex items-baseline justify-between gap-3">
                    <span className="text-body-sm font-semibold text-content">
                        {p.name}
                    </span>
                    <span className="font-mono text-body-sm font-semibold text-content">
                        {share(p.passed, joined)}
                    </span>
                </span>
                <span
                    aria-hidden
                    className="mt-1.5 block h-2 overflow-hidden rounded-full bg-surface-sunken"
                >
                    <span
                        className="block h-full rounded-full bg-brand"
                        style={{
                            width: `${joined > 0 ? (p.passed / joined) * 100 : 0}%`,
                        }}
                    />
                </span>
                {!brief && (
                    <span className="mt-1.5 block text-label-sm text-content-muted">
                        {p.parts.join(" · ")}
                    </span>
                )}
            </li>
        ))}
    </ol>
);

/** The share of new members still going after each step. Pointing at a step says how people got past it. */
const JourneyPlot = ({
    points,
    joined,
    brief = false,
}: {
    points: JourneyPoint[];
    /** Who the shares are of. */
    joined: number;
    /** The line and no more, for the overview. */
    brief?: boolean;
}) => {
    const height = brief ? HEIGHT.brief : HEIGHT.full;
    const count = points.length;
    const cursor = usePlotCursor<HTMLDivElement>(count);
    const [focused, setFocused] = useState(false);
    const shown = cursor.engaged || focused;
    // Each point sits in the middle of its column, over its name.
    const x = (i: number) => ((i + 0.5) / count) * 100;
    const y = (passed: number) =>
        height - (joined > 0 ? passed / joined : 0) * (height - TOP);
    const at = points[cursor.index]!;
    const line = points.map((p, i) => `${x(i)},${y(p.passed)}`).join(" L");

    return (
        <>
            <Steps points={points} joined={joined} brief={brief} />
            <div
                ref={cursor.ref}
                {...sliderProps(
                    "New members still going after each step",
                    cursor.index,
                    count,
                    `${at.name}, ${share(at.passed, joined)}: ${at.parts.join(", ")}`
                )}
                {...cursor.handlers}
                onFocus={() => setFocused(true)}
                onBlur={() => {
                    setFocused(false);
                    cursor.handlers.onBlur();
                }}
                className="cursor-crosshair rounded-xs focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand max-sm:hidden"
            >
                <div className="relative" style={{ height }}>
                    <svg
                        viewBox={`0 0 100 ${height}`}
                        preserveAspectRatio="none"
                        aria-hidden
                        className="absolute inset-0 size-full"
                    >
                        <path
                            d={`M${x(0)},${height} L${line} L${x(count - 1)},${height} Z`}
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
                            y1={height - 0.5}
                            y2={height - 0.5}
                            stroke="var(--color-subtle)"
                            vectorEffect="non-scaling-stroke"
                        />
                    </svg>
                    {points.map((p, i) => (
                        <span
                            key={p.name}
                            aria-hidden
                            className="pointer-events-none absolute"
                            style={{ left: `${x(i)}%`, top: y(p.passed) }}
                        >
                            <span
                                className={cn(
                                    "absolute -translate-1/2 rounded-full bg-brand ring-2 ring-surface-raised",
                                    shown && i === cursor.index
                                        ? "size-3.5"
                                        : "size-2.5"
                                )}
                            />
                            <span className="absolute bottom-3 -translate-x-1/2 font-mono text-label text-content tabular-nums">
                                {share(p.passed, joined)}
                            </span>
                        </span>
                    ))}
                    {shown && (
                        <span
                            aria-hidden
                            className="pointer-events-none absolute z-10"
                            style={{
                                left: `${x(cursor.index)}%`,
                                top: y(at.passed),
                            }}
                        >
                            <Tip
                                point={at}
                                joined={joined}
                                above={y(at.passed) > height * 0.6}
                                side={
                                    cursor.index === 0
                                        ? "start"
                                        : cursor.index === count - 1
                                          ? "end"
                                          : "middle"
                                }
                            />
                        </span>
                    )}
                </div>
                <div
                    aria-hidden
                    className="mt-2.5 grid text-center text-label"
                    style={{
                        gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))`,
                    }}
                >
                    {points.map((p, i) => (
                        <span
                            key={p.name}
                            className={
                                shown && i === cursor.index
                                    ? "font-medium text-content"
                                    : "text-content-muted"
                            }
                        >
                            {p.name}
                        </span>
                    ))}
                </div>
            </div>
        </>
    );
};

export default JourneyPlot;
