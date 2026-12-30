import type { GameTimeToBeat } from "@playrates/shared";
import { figureClass } from "../../../components/ui/figureClass";
import { formatCount, formatHours, plural } from "../../../lib/format";
import { cn } from "../../../lib/cn";
import FactsHeading from "./FactsHeading";
import { factRow } from "./factRow";

type TimeTier = "hastily" | "normally" | "completely";
const TIERS: readonly TimeTier[] = ["hastily", "normally", "completely"];

/* IGDB's three, in the words players know them by from HowLongToBeat.
   Each its own colour, longest in the gold a full set of achievements
   gets, so the three read apart before their labels do. */
const TIER: Record<TimeTier, { label: string; mark: string }> = {
    hastily: { label: "Main story", mark: "bg-chart-2" },
    normally: { label: "Main + extras", mark: "bg-chart-1" },
    completely: {
        label: "Completionist",
        mark: "bg-(image:--status-mastered-fill)",
    },
};

/** IGDB's players' times. */
const TimeToBeatPlate = ({ times }: { times: GameTimeToBeat }) => (
    <div>
        <FactsHeading
            title="Time to beat"
            note={
                times.count > 0
                    ? `${formatCount(times.count)} ${plural(times.count, "player")} via IGDB`
                    : "via IGDB"
            }
        />
        <dl>
            {TIERS.map((tier) => (
                <div key={tier} className={factRow}>
                    <dt className="flex min-w-0 items-center gap-2.5 text-body-sm text-content-secondary">
                        <span
                            aria-hidden
                            className={cn(
                                "h-4 w-1 shrink-0 rounded-[2px]",
                                TIER[tier].mark,
                                times[tier] === null && "opacity-40"
                            )}
                        />
                        {TIER[tier].label}
                    </dt>
                    <dd
                        className={figureClass(
                            "row",
                            times[tier] === null
                                ? "text-content-muted"
                                : undefined
                        )}
                    >
                        {formatHours(times[tier])}
                    </dd>
                </div>
            ))}
        </dl>
    </div>
);

export default TimeToBeatPlate;
