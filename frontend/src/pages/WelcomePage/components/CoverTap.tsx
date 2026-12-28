import { Check, Heart } from "lucide-react";
import type { OnboardingList } from "@playrates/shared";
import GameCover from "../../../components/game/GameCover";
import { cn } from "../../../lib/cn";
import { releaseYear } from "../../../lib/format";

export interface CoverGame {
    id: number;
    title: string;
    coverUrl: string | null;
    releaseDate: string | null;
}

const TONE: Record<OnboardingList, { ring: string; mark: string }> = {
    played: { ring: "ring-brand", mark: "bg-brand" },
    backlog: { ring: "ring-status-backlog", mark: "bg-status-backlog" },
    wishlist: { ring: "ring-status-wishlist", mark: "bg-status-wishlist" },
};

/** A cover to tap, that says so once it's picked. */
const CoverTap = ({
    game,
    list,
    picked,
    fixed,
    onTap,
}: {
    game: CoverGame;
    list: OnboardingList;
    picked: boolean;
    /** On the shelf from before, with a history: it's not for here to undo. */
    fixed?: boolean;
    onTap: () => void;
}) => {
    const Mark = list === "wishlist" ? Heart : Check;
    const soon =
        !!game.releaseDate && Date.parse(game.releaseDate) > Date.now();
    return (
        <button
            type="button"
            aria-pressed={picked}
            aria-label={game.title}
            aria-disabled={fixed || undefined}
            onClick={fixed ? undefined : onTap}
            className={cn(
                "relative w-full cursor-pointer rounded-md transition-[box-shadow,transform] duration-150 active:scale-[0.97]",
                "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand",
                picked &&
                    cn(
                        "ring-3 ring-offset-2 ring-offset-surface",
                        TONE[list].ring
                    )
            )}
        >
            <GameCover
                coverUrl={game.coverUrl}
                title=""
                sizes="(min-width: 1024px) 220px, 33vw"
                className="aspect-3/4 w-full rounded-md bg-surface-sunken shadow-cover"
            />
            {!game.coverUrl && (
                <span className="absolute inset-0 grid place-items-center p-2 text-center text-label font-medium text-content-secondary">
                    {game.title}
                </span>
            )}
            {soon && !picked && (
                <span className="absolute bottom-1.5 left-1.5 rounded-xs bg-(--ink-950)/85 px-2 py-1 text-label-sm font-medium text-white">
                    Out {releaseYear(game.releaseDate!)}
                </span>
            )}
            {picked && (
                // The day's deeper colours in both themes: white is lost on
                // the night's.
                <span
                    className={cn(
                        "light wlc-pop absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-full text-white shadow-cover",
                        TONE[list].mark
                    )}
                >
                    <Mark
                        size={list === "wishlist" ? 14 : 15}
                        strokeWidth={3}
                        fill={list === "wishlist" ? "currentColor" : "none"}
                        aria-hidden
                    />
                </span>
            )}
        </button>
    );
};

export default CoverTap;
