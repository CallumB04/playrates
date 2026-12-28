import { Flame, ShieldCheck } from "lucide-react";
import type { Progress } from "@playrates/shared";
import AsideCard from "../../../components/ui/AsideCard";
import { cn } from "../../../lib/cn";
import { plural } from "../../../lib/format";
import { isAtRisk, weeksByMonth } from "../lib/streak";

const DAY_MONTH = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
});

const Streak = ({ data }: { data: Progress }) => {
    const { streak } = data;
    const atRisk = isAtRisk(streak, new Date());
    const months = weeksByMonth(streak.history);
    const current = streak.history.at(-1)?.week;
    const back = DAY_MONTH.format(new Date(data.periods.month.end));

    return (
        <AsideCard title="Streak">
            <div className="flex items-baseline gap-2">
                <Flame
                    size={20}
                    className={cn(
                        "self-center",
                        streak.weeks > 0 ? "text-accent" : "text-content-muted"
                    )}
                    aria-hidden
                />
                <span className="font-display text-3xl leading-none font-bold text-content tabular-nums">
                    {streak.weeks}
                </span>
                <span className="text-body text-content-secondary">
                    {plural(streak.weeks, "week")}
                </span>
                <span className="ml-auto text-label text-content-muted">
                    Best {streak.best} {plural(streak.best, "week")}
                </span>
            </div>

            {/* Stacked on a phone: beside the shield, the weeks had half
                the card and the months no room for their names. */}
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-0 sm:divide-x sm:divide-subtle">
                <div className="sm:pr-3">
                    <div
                        className="flex gap-1"
                        role="img"
                        aria-label={`${streak.history.filter((w) => w.state !== "empty").length} of the last ${streak.history.length} weeks kept`}
                    >
                        {months.map((m, i) => (
                            <div
                                key={`${m.label}${i}`}
                                className="flex min-w-0 flex-1 flex-col gap-[3px]"
                            >
                                <span className="mb-0.5 h-2.5 truncate text-center text-[10px] leading-none text-content-muted">
                                    {/* A month cut short at the start has no
                                        room for its name. */}
                                    {m.weeks.length >= 3 ? m.label : ""}
                                </span>
                                {m.weeks.map((w) => (
                                    <WeekCell
                                        key={w.week}
                                        state={w.state}
                                        now={w.week === current}
                                    />
                                ))}
                            </div>
                        ))}
                    </div>
                    <ul className="mt-2.5 flex flex-col gap-1.5 text-label text-content-secondary">
                        <li className="flex items-center gap-1.5">
                            <WeekCell state="active" swatch />
                            Played
                        </li>
                        <li className="flex items-center gap-1.5">
                            <WeekCell state="shield" swatch />
                            Shielded
                        </li>
                        <li className="flex items-center gap-1.5">
                            <WeekCell state="empty" swatch />
                            Missed
                        </li>
                    </ul>
                </div>

                <div
                    className="flex items-center gap-3 border-t border-subtle pt-4 text-left sm:flex-col sm:justify-center sm:gap-2 sm:border-t-0 sm:pt-0 sm:pl-3 sm:text-center"
                    title="A shield covers a missed week, so your streak carries on. One free a month."
                >
                    <span
                        className={cn(
                            "grid size-14 place-items-center rounded-md",
                            streak.freeShield
                                ? "bg-accent-quiet text-accent-content"
                                : "bg-surface-sunken text-content-muted"
                        )}
                    >
                        <ShieldCheck size={30} aria-hidden />
                    </span>
                    <span>
                        <span className="block text-body-sm font-semibold text-content">
                            {streak.freeShield ? "Shield ready" : "Shield used"}
                        </span>
                        <span className="block text-label text-content-secondary">
                            {streak.freeShield
                                ? "Covers a missed week"
                                : `Back on ${back}`}
                        </span>
                        {streak.spareShields > 0 && (
                            <span className="block text-label text-content-secondary">
                                +{streak.spareShields} spare
                            </span>
                        )}
                    </span>
                </div>
            </div>

            {atRisk && (
                <p className="mt-3 text-label-sm font-medium text-love-content">
                    At risk: do anything before Sunday to keep it.
                </p>
            )}
        </AsideCard>
    );
};

const WeekCell = ({
    state,
    now = false,
    swatch = false,
}: {
    state: Progress["streak"]["history"][number]["state"];
    now?: boolean;
    /** The key's small sample, not a week filling its column. */
    swatch?: boolean;
}) => (
    <span
        className={cn(
            "grid h-3.5 place-items-center rounded-[3px]",
            swatch ? "w-4 shrink-0" : "w-full",
            state === "active"
                ? "earned-fill"
                : state === "shield"
                  ? "bg-accent-quiet text-accent-content"
                  : "bg-surface-sunken",
            now && "outline-2 outline-offset-1 outline-content-muted"
        )}
    >
        {state === "shield" && (
            <ShieldCheck size={9} strokeWidth={3} aria-hidden />
        )}
    </span>
);

export default Streak;
