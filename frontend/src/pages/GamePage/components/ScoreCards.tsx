import type { ReactNode } from "react";
import type { Game, GameStats } from "@playrates/shared";
import { formatCount, formatHours, formatPercent } from "../../../lib/format";
import CriticScore from "../../../lib/criticScore";
import { criticVerdict } from "../../../lib/criticVerdict";
import { cardClass } from "../../../components/ui/cardClass";
import { figureClass } from "../../../components/ui/figureClass";
import { Skeleton } from "../../../components/ui/Skeleton";
import AchievementRing from "../../../components/gamelog/AchievementRing";
import { completionTone } from "../../../lib/completionTone";
import { cn } from "../../../lib/cn";

/** A titled group of tiles, its source or basis in the corner. */
const Group = ({
    label,
    hint,
    className,
    children,
}: {
    label: string;
    hint?: string;
    className?: string;
    children: ReactNode;
}) => (
    <div className={cn("flex flex-col", className)}>
        <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-label text-content-muted">{label}</h2>
            {hint && (
                <span className="text-label-sm text-content-muted">{hint}</span>
            )}
        </div>
        {/* Fills what's left, so both groups' wells end level. */}
        <div className="flex-1">{children}</div>
    </div>
);

/** A figure in a well, as the time-to-beat tiles are. */
const Tile = ({
    label,
    loading = false,
    children,
}: {
    label: string;
    loading?: boolean;
    children: ReactNode;
}) => (
    <div className="flex h-full min-w-0 flex-col rounded-md bg-surface-sunken px-3 py-3 sm:px-4">
        {/* Wraps on a phone, where "Avg. achievements" is wider than its
            tile; the figures sit on the tiles' foot so they stay level. */}
        <span className="line-clamp-2 text-label-sm text-content-muted">
            {label}
        </span>
        <span
            className={figureClass(
                "lg",
                "mt-auto truncate pt-1.5 leading-none"
            )}
        >
            {loading ? (
                <Skeleton className="inline-block h-[1em] w-14 align-top" />
            ) : (
                children
            )}
        </span>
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
            <AchievementRing done={value} total={1} size={20} bare />
        </span>
    );

/**
 * What the critics gave it beside what players here put into it. The critic
 * score is somebody else's number and is labelled as theirs.
 */
const ScoreCards = ({
    game,
    stats,
}: {
    game: Game;
    stats: GameStats | undefined;
}) => {
    return (
        <section
            className={cardClass(
                "grid gap-x-6 gap-y-5 px-5 py-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]",
                { padding: "none" }
            )}
        >
            <Group label="Critic score" hint="via IGDB">
                <div className="flex h-full min-h-20 items-center gap-3 rounded-md bg-surface-sunken px-3 py-3 sm:px-4">
                    {game.criticScore !== null ? (
                        <>
                            <CriticScore score={game.criticScore} size="lg" />
                            <p className="text-body-sm text-content-secondary">
                                {criticVerdict(game.criticScore)}
                            </p>
                        </>
                    ) : (
                        <p className="text-body-sm text-content-muted">
                            No critic score
                        </p>
                    )}
                </div>
            </Group>

            <Group label="On PlayRates">
                {/* "achievements" is the longest word here, and on a
                    phone a third of the row is a few pixels short of it. */}
                <div className="grid h-full min-h-20 grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)_minmax(0,1.2fr)] gap-2 sm:grid-cols-3">
                    <Tile label="Logs">{formatCount(game.logCount)}</Tile>
                    <Tile label="Avg. hours" loading={!stats}>
                        {formatHours(stats?.avgHoursPlayed ?? 0)}
                    </Tile>
                    <Tile label="Avg. achievements" loading={!stats}>
                        <AverageCompletion
                            value={stats?.avgCompletion ?? null}
                        />
                    </Tile>
                </div>
            </Group>
        </section>
    );
};

export default ScoreCards;
