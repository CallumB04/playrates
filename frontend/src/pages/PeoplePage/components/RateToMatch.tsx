import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { queryKeys } from "../../../api";
import GameCover from "../../../components/game/GameCover";
import { useLogFlow } from "../../../components/gamelog/useLogFlow";
import Button from "../../../components/ui/Button";
import { buttonClass } from "../../../components/ui/buttonClass";
import RatingBadge from "../../../components/ui/RatingBadge";
import { useMyShelf } from "../../../hooks/queries/useGameLogs";

/** As many as two people must both have rated before they're a match. */
const NEEDED = 3;

/**
 * Where the closest match goes, while there isn't one: what gets them one,
 * on their own games. Never a guess at who it might be.
 */
const RateToMatch = () => {
    const { data } = useMyShelf("played", { limit: 24 });
    const flow = useLogFlow();
    const client = useQueryClient();
    const games = (data?.data ?? []).flatMap((entry) =>
        entry.game ? [{ ...entry.game, rating: entry.rollup.rating }] : []
    );
    const rated = games.filter((game) => game.rating !== null);

    // One more rated here may be the one that finds somebody.
    const count = data ? rated.length : undefined;
    const before = useRef(count);
    useEffect(() => {
        if (before.current !== undefined && count !== before.current) {
            void client.invalidateQueries({
                queryKey: queryKeys.friends.people,
            });
        }
        before.current = count;
    }, [count, client]);

    if (!data) return <div aria-busy className="min-h-72" />;
    const enough = rated.length >= NEEDED;
    const unrated = games.filter((game) => game.rating === null);
    const slots = enough
        ? unrated.slice(0, NEEDED)
        : [...rated, ...unrated].slice(0, NEEDED);
    const empty = enough ? 0 : NEEDED - slots.length;
    return (
        <section className="flex flex-col gap-5 lg:flex-row lg:items-center lg:gap-14">
            <div className="flex flex-col gap-5 lg:flex-1 lg:items-start">
                <h2 className="font-display text-section text-balance text-content lg:text-title">
                    {enough
                        ? "Nobody rates like you yet. Rate more games to find them."
                        : "Rate three games to see who rates like you"}
                </h2>
                {slots.length === 0 && (
                    <Link
                        to="/library"
                        className={buttonClass(
                            "primary",
                            "w-full sm:w-52",
                            "lg"
                        )}
                    >
                        Browse the library
                    </Link>
                )}
            </div>
            {slots.length + empty > 0 && (
                <ul className="grid shrink-0 grid-cols-3 gap-3 sm:max-w-md sm:gap-4 lg:w-[440px]">
                    {slots.map((game) => (
                        <li key={game.id} className="flex flex-col gap-2.5">
                            <Link
                                to={`/game/${game.id}`}
                                aria-label={game.title}
                                className="block rounded-md lift hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                            >
                                <GameCover
                                    coverUrl={game.coverUrl}
                                    title={game.coverUrl ? "" : game.title}
                                    sizes="(min-width: 40rem) 140px, 105px"
                                    className="aspect-3/4 rounded-md shadow-cover"
                                />
                            </Link>
                            {game.rating === null ? (
                                <Button
                                    size="touch"
                                    aria-label={`Rate ${game.title}`}
                                    onClick={() => flow.open(game.id)}
                                    className="w-full px-2!"
                                >
                                    Rate
                                </Button>
                            ) : (
                                <span className="grid h-11 place-items-center">
                                    <RatingBadge
                                        value={game.rating}
                                        size="md"
                                    />
                                </span>
                            )}
                        </li>
                    ))}
                    {Array.from({ length: empty }, (_, i) => (
                        <li key={i} className="flex flex-col gap-2.5">
                            <Link
                                to="/library"
                                aria-label="Find a game you’ve played"
                                className="grid aspect-3/4 place-items-center rounded-md border-2 border-dashed border-strong text-content-secondary lift hover:border-brand hover:text-content focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                            >
                                <Plus size={26} aria-hidden />
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
};

export default RateToMatch;
