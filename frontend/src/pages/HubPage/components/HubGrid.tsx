import type { Game, GameSort } from "@playrates/shared";
import GameTile from "../../../components/game/GameTile";
import { useTileActions } from "../../../components/game/useTileActions";
import { TileSkeleton } from "../../../components/ui/Skeleton";
import { cn } from "../../../lib/cn";
import { usePlatforms } from "../../../hooks/queries/useGames";
import { libraryFoot } from "../../LibraryPage/lib/libraryFoot";
import { logMeta } from "../../LibraryPage/lib/logMeta";

const GRID =
    "grid grid-cols-3 gap-x-4 gap-y-5 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7";

export const HubGridSkeleton = ({ tiles }: { tiles: number }) => (
    <div className={GRID}>
        {Array.from({ length: tiles }, (_, i) => (
            <TileSkeleton key={i} />
        ))}
    </div>
);

const HubGrid = ({ games, sort }: { games: Game[]; sort: GameSort }) => {
    const { data: platforms } = usePlatforms();
    const { actionsFor, statusFor, logFor } = useTileActions();
    return (
        <div className={cn(GRID, "stagger")}>
            {games.map((game) => {
                const log = logFor(game.id);
                const foot = libraryFoot(game, sort, log);
                return (
                    <GameTile
                        key={game.id}
                        gameId={game.id}
                        title={game.title}
                        coverUrl={game.coverUrl}
                        platformSlugs={game.platforms}
                        platforms={platforms ?? []}
                        rating={foot.rating}
                        ratingIsAverage={foot.average}
                        footValue={foot.value}
                        status={statusFor(game)}
                        meta={logMeta(log)}
                        actions={actionsFor(game)}
                        narrowFoot
                    />
                );
            })}
        </div>
    );
};

export default HubGrid;
