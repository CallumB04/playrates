import type { Game, GameLogSummary } from "@playrates/shared";
import HypeFlames from "../../../components/gamelog/HypeFlames";
import StatusBadge from "../../../components/ui/StatusBadge";
import { displayStatusFor } from "../../../constants/gameStatus";
import { cn } from "../../../lib/cn";
import { releaseYear } from "../../../lib/format";
import { titleSize } from "../lib/titleSize";
import CoverCarousel from "./CoverCarousel";

/** The game's name. Below lg its cover sits beside it, so the buttons and
 *  the description are on a phone's first screen; from lg the cover has a
 *  column of its own (GameCoverPlate). */
const GameHeader = ({
    game,
    log,
    hype,
    className,
}: {
    game: Game;
    log: GameLogSummary | undefined;
    hype: number | null;
    className?: string;
}) => (
    <header
        className={cn(
            "flex min-w-0 items-end gap-4 sm:gap-6 lg:block",
            className
        )}
    >
        <CoverCarousel
            covers={[{ url: game.coverUrl, label: null }, ...game.altCovers]}
            title={game.title}
            compact
            className="w-[38%] max-w-[190px] shrink-0 lg:hidden"
        />
        <div
            className={cn(
                "min-w-0 flex-1 lg:pb-0",
                // Level with the cover's foot, not with the arrows under it.
                game.altCovers.length > 0 ? "pb-8" : "pb-1"
            )}
        >
            <h1
                className={cn(
                    "font-display text-display text-pretty wrap-break-word text-content on-backdrop",
                    titleSize(game.title)
                )}
            >
                {game.title}
            </h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-body-sm text-content-secondary on-backdrop lg:hidden">
                {releaseYear(game.releaseDate)}
                {log && (
                    <StatusBadge
                        status={displayStatusFor(log.status, log.playedStatus)}
                    />
                )}
                {log?.status === "backlog" &&
                    log.logs.length === 1 &&
                    hype !== null && <HypeFlames hype={hype} />}
            </div>
        </div>
    </header>
);

export default GameHeader;
