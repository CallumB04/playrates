import type { GameTimeToBeat } from "@playrates/shared";
import { cardClass } from "../../../components/ui/cardClass";
import { figureClass } from "../../../components/ui/figureClass";
import { formatHours } from "../../../lib/format";

const COLUMNS = [
    { key: "hastily", label: "Rushed" },
    { key: "normally", label: "With extras" },
    { key: "completely", label: "To 100%" },
] as const;

/** IGDB's players' times, side by side. */
const TimeToBeatPlate = ({ times }: { times: GameTimeToBeat }) => (
    <section className={cardClass("px-5 py-5", { padding: "none" })}>
        <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-label text-content-muted">Time to beat</h2>
            <span className="text-label-sm text-content-muted">via IGDB</span>
        </div>
        <dl className="grid grid-cols-3 gap-2">
            {COLUMNS.map(({ key, label }) => (
                <div
                    key={key}
                    className="min-w-0 rounded-md bg-surface-sunken px-3 py-3 sm:px-4"
                >
                    <dt className="truncate text-label-sm text-content-muted">
                        {label}
                    </dt>
                    {/* A size down on a phone, where "126.7h" didn't fit. */}
                    <dd
                        className={figureClass(
                            "row",
                            "mt-1.5 truncate sm:text-figure-lg"
                        )}
                    >
                        {formatHours(times[key])}
                    </dd>
                </div>
            ))}
        </dl>
    </section>
);

export default TimeToBeatPlate;
