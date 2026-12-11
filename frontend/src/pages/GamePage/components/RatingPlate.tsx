import { useId, useState, type KeyboardEvent, type PointerEvent } from "react";
import RatingBadge from "../../../components/ui/RatingBadge";
import { cardClass } from "../../../components/ui/cardClass";
import { popoverClass } from "../../../components/ui/popover";
import { formatCount, formatRating, plural } from "../../../lib/format";
import { cn } from "../../../lib/cn";
import {
    BUCKET_COUNT,
    bucketAt,
    bucketOf,
    bucketRating,
    bucketReadout,
    medianOf,
} from "../lib/ratingBuckets";

interface RatingPlateProps {
    average: number | null;
    ratingCount: number;
    /** Twenty buckets of 0.5, the first (0, 0.5] and the last (9.5, 10]. */
    buckets: number[];
}

const MAX = 10;
const PLOT_HEIGHT = 74;

/* A mean alone can't tell a divisive game from a consistently mediocre one,
   so the shape is the point and the figure is the headline on it. */
const RatingPlate = ({ average, ratingCount, buckets }: RatingPlateProps) => {
    const peak = Math.max(1, ...buckets);
    const median = medianOf(buckets);
    const total = buckets.reduce((a, b) => a + b, 0);
    const [active, setActive] = useState<number | null>(null);
    const tipId = useId();

    const pick = (event: PointerEvent<HTMLDivElement>) => {
        const box = event.currentTarget.getBoundingClientRect();
        setActive(bucketAt((event.clientX - box.left) / box.width));
    };

    const step = (event: KeyboardEvent<HTMLDivElement>) => {
        const from = active ?? (median !== null ? bucketOf(median) : 0);
        const next =
            event.key === "ArrowLeft"
                ? Math.max(0, from - 1)
                : event.key === "ArrowRight"
                  ? Math.min(BUCKET_COUNT - 1, from + 1)
                  : event.key === "Home"
                    ? 0
                    : event.key === "End"
                      ? BUCKET_COUNT - 1
                      : undefined;
        if (event.key === "Escape") setActive(null);
        if (next === undefined) return;
        event.preventDefault();
        setActive(next);
    };

    const readout =
        active !== null ? bucketReadout(buckets[active] ?? 0, total) : null;

    return (
        <section
            className={cardClass(
                "grid items-center gap-6 px-5 py-5 sm:grid-cols-[auto_minmax(0,1fr)]",
                { padding: "none" }
            )}
        >
            <div className="sm:border-r sm:border-subtle sm:pr-6">
                <h2 className="text-label text-content-muted">
                    PlayRates average
                </h2>
                <p className="mt-2 whitespace-nowrap">
                    <RatingBadge value={average} size="lg" average />
                </p>
                <p className="mt-1.5 text-body-sm text-content-muted">
                    {ratingCount === 0
                        ? "No ratings yet"
                        : `${formatCount(ratingCount)} ${plural(
                              ratingCount,
                              "rating"
                          )}${median !== null ? ` · median ${formatRating(median)}` : ""}`}
                </p>
            </div>

            <div>
                {/* Hover, a tap or the arrow keys pick a bar. Touch only
                    picks on a tap, so scrolling past doesn't light bars. */}
                <div
                    className="relative outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
                    style={{ height: PLOT_HEIGHT }}
                    tabIndex={total > 0 ? 0 : undefined}
                    aria-describedby={readout ? tipId : undefined}
                    onPointerMove={(event) => {
                        if (total > 0 && event.pointerType !== "touch")
                            pick(event);
                    }}
                    onPointerDown={(event) => {
                        if (total > 0) pick(event);
                    }}
                    onPointerLeave={(event) => {
                        if (event.pointerType !== "touch") setActive(null);
                    }}
                    onFocus={() => {
                        if (median !== null)
                            setActive((now) => now ?? bucketOf(median));
                    }}
                    onBlur={() => setActive(null)}
                    onKeyDown={step}
                >
                    <div
                        className="flex h-full items-end gap-[3px]"
                        role="img"
                        aria-label={
                            ratingCount === 0
                                ? "No ratings to chart"
                                : `Rating distribution across ${formatCount(ratingCount)} ratings`
                        }
                    >
                        {buckets.map((count, i) => (
                            <span
                                key={i}
                                className={cn(
                                    "min-h-px flex-1 rounded-t-xs transition-opacity duration-150",
                                    count > 0 ? "bg-brand" : "bg-strong",
                                    active !== null &&
                                        active !== i &&
                                        "opacity-40"
                                )}
                                style={{
                                    height: `${Math.round((count / peak) * PLOT_HEIGHT)}px`,
                                }}
                            />
                        ))}
                    </div>

                    {/* The average gets its own marker rather than tinting a
                        bucket, which looked like data when the bucket was
                        empty. */}
                    {average !== null && (
                        <span
                            aria-hidden
                            className="absolute inset-y-0 w-px bg-accent"
                            style={{ left: `${(average / MAX) * 100}%` }}
                        >
                            <span className="absolute -top-0.5 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-accent" />
                        </span>
                    )}

                    {/* Centred over its bar, except near the ends, where it
                        hangs inwards rather than off the card. */}
                    {active !== null && readout && (
                        <span
                            id={tipId}
                            role="tooltip"
                            className={popoverClass(
                                cn(
                                    "pointer-events-none absolute bottom-[calc(100%+0.5rem)] z-30 block px-3 py-2 whitespace-nowrap",
                                    active < 3
                                        ? "[--pop-origin:bottom_left]"
                                        : active > BUCKET_COUNT - 4
                                          ? "-translate-x-full [--pop-origin:bottom_right]"
                                          : "-translate-x-1/2 [--pop-origin:bottom]"
                                )
                            )}
                            style={{
                                left: `${
                                    ((active < 3
                                        ? active
                                        : active > BUCKET_COUNT - 4
                                          ? active + 1
                                          : active + 0.5) /
                                        BUCKET_COUNT) *
                                    100
                                }%`,
                            }}
                        >
                            <span className="block text-body-sm font-semibold text-content">
                                Rated {formatRating(bucketRating(active))}
                            </span>
                            <span className="block text-label-sm text-content-secondary">
                                {readout.people} · {readout.share}
                            </span>
                        </span>
                    )}
                </div>
                <div className="mt-2 flex justify-between border-t border-subtle pt-2 font-mono text-[10px] text-content-muted">
                    {["0", "2.5", "5", "7.5", "10"].map((tick) => (
                        <span key={tick}>{tick}</span>
                    ))}
                </div>
            </div>
        </section>
    );
};

export default RatingPlate;
