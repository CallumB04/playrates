import type { UserStats } from "@playrates/shared";
import type { GameLogWithGame } from "../../../api";
import RatingBadge from "../../../components/ui/RatingBadge";
import { formatCount, formatHours, plural } from "../../../lib/format";
import YearChart from "./YearChart";

/** This year in three figures and twelve bars. Nothing until it has a game
 *  in it. */
const YourYear = ({
    logs,
    stats,
}: {
    /** This year's played logs, for the bars. */
    logs: GameLogWithGame[];
    stats: UserStats | undefined;
}) => {
    if (!stats || stats.gameCount === 0) return null;
    return (
        <section aria-labelledby="home-year">
            <h2
                id="home-year"
                className="mb-4 font-display text-section text-content"
            >
                Your {new Date().getFullYear()}
            </h2>
            <div className="grid gap-6 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-end lg:gap-14">
                <dl className="flex flex-wrap gap-x-6 gap-y-4 sm:gap-x-10">
                    <div className="flex flex-col-reverse gap-1.5">
                        <dt className="text-label text-content-secondary">
                            {plural(stats.gameCount, "game")} played
                        </dt>
                        <dd className="font-display text-figure text-content tabular-nums">
                            {formatCount(stats.gameCount)}
                        </dd>
                    </div>
                    {stats.hoursPlayed > 0 && (
                        <div className="flex flex-col-reverse gap-1.5">
                            <dt className="text-label text-content-secondary">
                                played
                            </dt>
                            <dd className="font-display text-figure text-content tabular-nums">
                                {formatHours(stats.hoursPlayed)}
                            </dd>
                        </div>
                    )}
                    {stats.averageRating != null && (
                        <div className="flex flex-col-reverse gap-1.5">
                            <dt className="text-label text-content-secondary">
                                average rating
                            </dt>
                            <dd>
                                <RatingBadge
                                    value={stats.averageRating}
                                    size="lg"
                                    average
                                />
                            </dd>
                        </div>
                    )}
                </dl>
                <YearChart logs={logs} barsClassName="h-24" />
            </div>
        </section>
    );
};

export default YourYear;
