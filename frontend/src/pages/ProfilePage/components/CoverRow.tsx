import { Link } from "react-router-dom";
import type { Game } from "@playrates/shared";
import ArtBackdrop from "../../../components/game/ArtBackdrop";
import GameCover from "../../../components/game/GameCover";
import HiddenGameTile from "../../../components/game/HiddenGame";
import { cn } from "../../../lib/cn";

export type CoverGame = Pick<Game, "id" | "title" | "coverUrl">;

/* By how many there are, so any number fills its rows. The first is a
   phone or a side column, the second anything wider. */
const GRID: Record<number, string> = {
    2: "grid-cols-2",
    3: "grid-cols-3",
    4: "grid-cols-2 @min-[30rem]:grid-cols-4",
    // Two large and three small on a phone.
    5: "grid-cols-6 *:col-span-2 *:nth-[-n+2]:col-span-3 @min-[30rem]:grid-cols-5 @min-[30rem]:*:col-span-1!",
    6: "grid-cols-3 @min-[30rem]:grid-cols-6",
};

const LINK =
    "block lift hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

/** One or two games have the width to be named, each on the colours of its
 *  own cover. */
const Feature = ({
    game,
    alone,
    priority,
}: {
    game: CoverGame;
    alone: boolean;
    priority: boolean;
}) => (
    <Link
        to={`/game/${game.id}`}
        className={cn(
            LINK,
            "relative isolate flex h-full items-center gap-4 overflow-hidden rounded-lg bg-surface-raised p-4 shadow-plate @min-[30rem]:gap-6 @min-[30rem]:p-5"
        )}
    >
        <ArtBackdrop url={game.coverUrl} fade="panel" />
        <GameCover
            coverUrl={game.coverUrl}
            title=""
            sizes="190px"
            priority={priority}
            className={cn(
                "aspect-3/4 shrink-0 rounded-md shadow-cover",
                alone ? "w-28 @min-[30rem]:w-44" : "w-24 @min-[30rem]:w-32"
            )}
        />
        <span
            className={cn(
                "min-w-0 font-display text-balance [overflow-wrap:anywhere] text-content",
                alone ? "text-section" : "text-heading"
            )}
        >
            {game.title}
        </span>
    </Link>
);

/** Up to six games as covers alone, in order, filling the width whatever
 *  their number. */
const CoverRow = ({
    games,
    priority = false,
}: {
    /** Null keeps the place of one this viewer has chosen not to see. */
    games: (CoverGame | null)[];
    /** Near the top of the page: the first is fetched first. */
    priority?: boolean;
}) => {
    const shown = games.filter((game): game is CoverGame => !!game);
    if (games.length <= 2 && shown.length === games.length)
        return (
            <ol
                className={cn(
                    "grid stagger gap-3",
                    games.length === 2 && "@min-[30rem]:grid-cols-2"
                )}
            >
                {shown.map((game, i) => (
                    <li key={game.id}>
                        <Feature
                            game={game}
                            alone={games.length === 1}
                            priority={priority && i === 0}
                        />
                    </li>
                ))}
            </ol>
        );
    return (
        <ol
            className={cn(
                "grid stagger gap-2.5 @min-[30rem]:gap-4 @min-[60rem]:gap-5",
                GRID[Math.max(2, games.length)]
            )}
        >
            {games.map((game, i) => (
                <li key={game?.id ?? `hidden-${i}`}>
                    {game ? (
                        <Link
                            to={`/game/${game.id}`}
                            aria-label={game.title}
                            className={cn(LINK, "rounded-md")}
                        >
                            <GameCover
                                coverUrl={game.coverUrl}
                                title={game.title}
                                sizes="(min-width: 40rem) 220px, 45vw"
                                priority={priority && i === 0}
                                className="aspect-3/4 w-full rounded-md shadow-cover"
                            />
                        </Link>
                    ) : (
                        <HiddenGameTile />
                    )}
                </li>
            ))}
        </ol>
    );
};

export default CoverRow;
