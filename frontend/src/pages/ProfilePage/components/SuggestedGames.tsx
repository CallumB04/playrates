import { useState } from "react";
import { Check, Plus } from "lucide-react";
import type { Game } from "@playrates/shared";
import GameCover from "../../../components/game/GameCover";
import { cn } from "../../../lib/cn";

export type SuggestedGame = Pick<Game, "id" | "title" | "coverUrl">;

interface SuggestedGamesProps {
    /** Said as a line, not a heading: it's an aside to the games there. */
    title: string;
    games: SuggestedGame[];
    /** Takes it; a rejection puts the cover back as it was. */
    onPick: (game: SuggestedGame) => Promise<unknown>;
    /** What a press does, for a screen reader: "Add Hades to your
     *  favourites". */
    label: (title: string) => string;
    centred?: boolean;
    className?: string;
}

/** Their own games, for a place with none in it yet: small beside the real
 *  thing, each a press to use. */
const SuggestedGames = ({
    title,
    games,
    onPick,
    label,
    centred = false,
    className,
}: SuggestedGamesProps) => {
    const [picked, setPicked] = useState<ReadonlySet<number>>(new Set());

    const pick = async (game: SuggestedGame) => {
        setPicked((now) => new Set(now).add(game.id));
        try {
            await onPick(game);
        } catch {
            setPicked((now) => {
                const next = new Set(now);
                next.delete(game.id);
                return next;
            });
        }
    };

    return (
        <div className={className}>
            <p className="text-body-sm text-content-secondary">{title}</p>
            <ul
                aria-label={title}
                className={cn(
                    // One row on a phone, of as many as fit at a size worth
                    // looking at.
                    "flex gap-1.5 sm:flex-wrap sm:gap-2",
                    centred
                        ? "mt-5 justify-center max-sm:*:nth-[n+5]:hidden"
                        : "mt-3 max-sm:*:nth-[n+6]:hidden"
                )}
            >
                {games.map((game) => {
                    const on = picked.has(game.id);
                    return (
                        <li key={game.id} className="w-15 min-w-0 sm:w-18">
                            <button
                                type="button"
                                onClick={() => void pick(game)}
                                // Read out as taken rather than gone quiet.
                                aria-disabled={on}
                                aria-pressed={on}
                                aria-label={label(game.title)}
                                title={game.title}
                                className={cn(
                                    "group relative block w-full cursor-pointer rounded-xs lift hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                                    on && "pointer-events-none"
                                )}
                            >
                                <GameCover
                                    coverUrl={game.coverUrl}
                                    title=""
                                    sizes="72px"
                                    className={cn(
                                        "aspect-3/4 w-full rounded-xs transition-opacity",
                                        on && "opacity-45"
                                    )}
                                />
                                <span
                                    aria-hidden
                                    className={cn(
                                        "absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-xs shadow-plate",
                                        on
                                            ? "bg-success text-white"
                                            : "bg-surface-raised text-content group-hover:bg-action group-hover:text-action-ink"
                                    )}
                                >
                                    {on ? (
                                        <Check size={12} strokeWidth={3} />
                                    ) : (
                                        <Plus size={12} strokeWidth={2.5} />
                                    )}
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
};

export default SuggestedGames;
