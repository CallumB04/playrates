import type { ReactNode } from "react";
import type { Game, GameStats } from "@playrates/shared";
import { formatHours, formatPercent } from "../../../lib/format";
import CriticScore from "../../../lib/criticScore";
import { criticVerdict } from "../../../lib/criticVerdict";
import { cardClass } from "../../../components/ui/cardClass";
import { figureClass } from "../../../components/ui/figureClass";
import { Skeleton } from "../../../components/ui/Skeleton";
import AchievementRing from "../../../components/gamelog/AchievementRing";
import { completionTone } from "../../../lib/completionTone";
import { cn } from "../../../lib/cn";
import { useGameTimeToBeat } from "../../../hooks/queries/useGames";
import FactsHeading from "./FactsHeading";
import { factRow } from "./factRow";
import RatingPlate from "./RatingPlate";
import TimeToBeatPlate from "./TimeToBeatPlate";

const Fact = ({
    label,
    loading = false,
    children,
}: {
    label: string;
    loading?: boolean;
    children: ReactNode;
}) => (
    <div className={factRow}>
        <dt className="text-body-sm text-content-secondary">{label}</dt>
        <dd className={figureClass("row")}>
            {loading ? <Skeleton className="h-[1em] w-14" /> : children}
        </dd>
    </div>
);

/** The figure in its band's colour, with the ring beside it. Nobody having
 *  recorded achievements is no figure at all, not nought per cent. */
const AverageCompletion = ({ value }: { value: number | null }) =>
    value === null ? (
        <span className="text-content-muted">–</span>
    ) : (
        <span className="inline-flex items-center gap-2">
            <span className={completionTone(value).text}>
                {formatPercent(value)}
            </span>
            <AchievementRing done={value} total={1} size={16} bare />
        </span>
    );

/**
 * Whether it's any good, and what it takes: the score here, then the
 * critics', what players put into it and how long it runs.
 */
const ScoreCards = ({
    game,
    stats,
}: {
    game: Game;
    stats: GameStats | undefined;
}) => {
    // An empty chart says nothing "no ratings" doesn't, and most games
    // have none yet.
    const rated = !!stats && stats.ratingCount > 0;
    const times = useGameTimeToBeat(game);
    return (
        <section
            className={cardClass("flex flex-col gap-6 p-5 sm:p-6", {
                padding: "none",
            })}
        >
            {rated && (
                <RatingPlate
                    average={stats.averageRating}
                    ratingCount={stats.ratingCount}
                    buckets={stats.ratingBuckets}
                />
            )}
            <div
                className={cn(
                    "grid gap-x-10 gap-y-6",
                    times && "sm:grid-cols-2"
                )}
            >
                <div>
                    <FactsHeading title="Players and critics" />
                    <dl>
                        <Fact label="Critic score, via IGDB">
                            {game.criticScore !== null ? (
                                <span className="flex items-center gap-2.5">
                                    <span className="font-sans text-label-sm text-content-muted max-sm:hidden">
                                        {criticVerdict(game.criticScore)}
                                    </span>
                                    <CriticScore
                                        score={game.criticScore}
                                        size="lg"
                                    />
                                </span>
                            ) : (
                                <span className="text-content-muted">–</span>
                            )}
                        </Fact>
                        <Fact label="Average hours" loading={!stats}>
                            {formatHours(stats?.avgHoursPlayed)}
                        </Fact>
                        <Fact label="Average achievements" loading={!stats}>
                            <AverageCompletion
                                value={stats?.avgCompletion ?? null}
                            />
                        </Fact>
                    </dl>
                </div>
                {times && <TimeToBeatPlate times={times} />}
            </div>
        </section>
    );
};

export default ScoreCards;
