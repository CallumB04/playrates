import { useState } from "react";
import { Check, Plus } from "lucide-react";
import GameCover from "../../../components/game/GameCover";
import type { SuggestedGame } from "../../../hooks/queries/useSuggestions";
import { cn } from "../../../lib/cn";
import { formatRelease } from "../../../lib/format";

interface SuggestedGamesProps {
    title: string;
    games: SuggestedGame[];
    /** Adds it; a rejection puts the cover back as it was. */
    onAdd: (game: SuggestedGame) => Promise<unknown>;
    /** Where the add goes, for a screen reader: "your wishlist". */
    to: string;
    className?: string;
}

/** Games to start an empty place with, each added by a tap on its cover. */
const SuggestedGames = ({
    title,
    games,
    onAdd,
    to,
    className,
}: SuggestedGamesProps) => {
    const [added, setAdded] = useState<ReadonlySet<number>>(new Set());

    const add = async (game: SuggestedGame) => {
        setAdded((now) => new Set(now).add(game.id));
        try {
            await onAdd(game);
        } catch {
            setAdded((now) => {
                const next = new Set(now);
                next.delete(game.id);
                return next;
            });
        }
    };

    return (
        <section className={className}>
            <h3 className="mb-3 font-display text-heading text-content">
                {title}
            </h3>
            <ul className="grid grid-cols-3 gap-x-2.5 gap-y-4 sm:grid-cols-6 sm:gap-x-3.5">
                {games.map((game) => {
                    const on = added.has(game.id);
                    return (
                        <li key={game.id} className="min-w-0">
                            <button
                                type="button"
                                onClick={() => void add(game)}
                                // Read out as added rather than gone quiet.
                                aria-disabled={on}
                                aria-pressed={on}
                                aria-label={`Add ${game.title} to ${to}`}
                                className={cn(
                                    "group block w-full cursor-pointer rounded-xs text-left lift focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                                    on && "pointer-events-none"
                                )}
                            >
                                <span className="relative block">
                                    <GameCover
                                        coverUrl={game.coverUrl}
                                        title={game.title}
                                        sizes="(min-width: 640px) 150px, 30vw"
                                        className={cn(
                                            "aspect-3/4 w-full overflow-hidden rounded-xs transition-opacity",
                                            on && "opacity-55"
                                        )}
                                    />
                                    <span
                                        aria-hidden
                                        className={cn(
                                            "absolute right-1.5 bottom-1.5 grid size-7 place-items-center rounded-sm shadow-plate",
                                            on
                                                ? "bg-success text-white"
                                                : "bg-action text-action-ink group-hover:bg-action-hover"
                                        )}
                                    >
                                        {on ? (
                                            <Check size={16} />
                                        ) : (
                                            <Plus size={16} />
                                        )}
                                    </span>
                                </span>
                                <span className="mt-2 line-clamp-2 block text-label font-medium text-content">
                                    {game.title}
                                </span>
                                {game.upcoming && game.releaseDate && (
                                    <span className="block text-label-sm text-content-secondary">
                                        Out{" "}
                                        {formatRelease(
                                            game.releaseDate,
                                            game.releasePrecision
                                        )}
                                    </span>
                                )}
                            </button>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
};

export default SuggestedGames;
