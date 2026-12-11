import type { GameTimeToBeat } from "@playrates/shared";
import { cardClass } from "../../../components/ui/cardClass";
import { figureClass } from "../../../components/ui/figureClass";
import { formatCount, formatHours } from "../../../lib/format";
import { cn } from "../../../lib/cn";

type TimeTier = "hastily" | "normally" | "completely";
const TIERS: readonly TimeTier[] = ["hastily", "normally", "completely"];

/* IGDB's three, in the words players know them by from HowLongToBeat.
   Each its own colour, longest in the gold a full set of achievements
   gets, so the three read apart before their labels do. */
const TIER: Record<TimeTier, { label: string; mark: string }> = {
    hastily: { label: "Main story", mark: "bg-chart-2" },
    normally: { label: "Main + extras", mark: "bg-chart-1" },
    completely: { label: "Completionist", mark: "bg-status-mastered" },
};

/** IGDB's players' times, side by side. */
const TimeToBeatPlate = ({ times }: { times: GameTimeToBeat }) => (
    <section className={cardClass("px-5 py-5", { padding: "none" })}>
        <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-label text-content-muted">Time to beat</h2>
            <span className="text-label-sm text-content-muted">
                {times.count > 0
                    ? `${formatCount(times.count)} ${times.count === 1 ? "player" : "players"} via IGDB`
                    : "via IGDB"}
            </span>
        </div>
        {/* Rows on a phone, where a third of the width couldn't
                hold "Completionist"; side by side from sm. */}
        <dl className="grid gap-2 sm:grid-cols-3">
            {TIERS.map((tier) => (
                <div
                    key={tier}
                    className="flex min-w-0 items-center gap-3 rounded-md bg-surface-sunken px-3.5 py-3 sm:flex-col sm:items-start sm:gap-1.5 sm:px-4"
                >
                    <dt className="flex min-w-0 flex-1 items-center gap-2 text-label-sm text-content-secondary sm:flex-none">
                        <span
                            aria-hidden
                            className={cn(
                                "size-2 shrink-0 rounded-[2px]",
                                TIER[tier].mark,
                                times[tier] === null && "opacity-40"
                            )}
                        />
                        <span className="truncate">{TIER[tier].label}</span>
                    </dt>
                    <dd
                        className={figureClass(
                            "row",
                            cn(
                                "shrink-0 sm:text-figure-lg",
                                times[tier] === null && "text-content-muted"
                            )
                        )}
                    >
                        {formatHours(times[tier])}
                    </dd>
                </div>
            ))}
        </dl>
    </section>
);

export default TimeToBeatPlate;
