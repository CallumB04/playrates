import { Link } from "react-router-dom";
import { ArrowRight, Plus } from "lucide-react";
import { igdbSized } from "@playrates/shared";
import GameCover from "../../../components/game/GameCover";
import Skeleton from "../../../components/ui/Skeleton";
import { STATUS_PRESENTATION } from "../../../constants/gameStatus";
import { useMyShelf } from "../../../hooks/queries/useGameLogs";
import { useUserWishlist } from "../../../hooks/queries/useWishlist";
import { cn } from "../../../lib/cn";
import { formatCount } from "../../../lib/format";
import { shelfPath } from "../../../lib/profilePaths";
import { shelfArt, type HeroGame } from "../lib/heroArt";
import { YEAR_LOGS } from "../lib/yearLogs";

/** The shelves not already at the top of the page. */
const SHELVES = ["played", "backlog", "wishlist"] as const;
type Shelf = (typeof SHELVES)[number];

/** Each cover of the fan, front first: a share of its box, so it's the same
 *  shape in a phone's third of the screen and a laptop's. */
const FAN = [
    "right-0 z-30 w-[64%]",
    "right-[23%] z-20 w-[57%] group-hover:-translate-x-1",
    "right-[50%] z-10 w-[50%] group-hover:-translate-x-2",
];
/** How much of each shelf to ask for: the fan, and more to find a picture
 *  among. Played is what the year's chart asks
 *  for further down, so the two share one answer. */
const COVERS_FROM: Record<Shelf, number> = {
    played: YEAR_LOGS,
    backlog: 8,
    wishlist: 8,
};

/** What an empty shelf offers, over a picture chosen by hand as the
 *  welcome's are: it's the first thing a new member sees, and they can be
 *  13. */
const EMPTY: Record<Shelf, { offer: string; art: string; at?: string }> = {
    // Marvel's Spider-Man
    played: {
        offer: "Add games you’ve played",
        art: "vfmpwxgrk6lubydwm4it",
        at: "object-[35%_20%]",
    },
    // Breath of the Wild
    backlog: {
        offer: "Line up what to play next",
        art: "ar3p2e",
        at: "object-[38%_50%]",
    },
    // Donkey Kong Bananza
    wishlist: { offer: "Save the games you want", art: "ar3p7p" },
};

const TILE =
    "relative isolate flex min-w-0 flex-col justify-end overflow-hidden rounded-lg p-2.5 max-sm:h-21 sm:p-4 lg:h-[158px] lg:flex-row lg:items-end lg:justify-between lg:rounded-xl lg:px-5 lg:py-4";
const FAN_BOX =
    "relative mx-auto mb-3 hidden aspect-[100/86] w-[72%] sm:block lg:order-last lg:mx-0 lg:mb-0 lg:h-[126px] lg:w-auto lg:shrink-0";
const LABEL = "text-body-sm font-semibold sm:text-name";

/** The shelf's own art, faintest where the words stand. */
const Art = ({ url, at }: { url: string; at?: string }) => (
    <img
        src={igdbSized(url, "screenshot_big")}
        alt=""
        decoding="async"
        className={cn(
            "absolute inset-0 -z-10 size-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 motion-reduce:transition-none",
            "[mask-image:linear-gradient(to_top,rgb(0_0_0/0.06),rgb(0_0_0/0.12)_22%,rgb(0_0_0/0.34)_48%,rgb(0_0_0/0.85))]",
            at
        )}
    />
);

const Fan = ({ games }: { games: HeroGame[] | undefined }) => (
    <span className={FAN_BOX}>
        {FAN.map((place, i) => {
            const game = games?.[i];
            if (games && !game) return null;
            return (
                <span
                    key={i}
                    className={cn(
                        "absolute bottom-0 block transition-transform duration-300 ease-out motion-reduce:transition-none",
                        place
                    )}
                >
                    {game ? (
                        <GameCover
                            coverUrl={game.coverUrl}
                            title=""
                            sizes="(min-width: 64rem) 104px, 80px"
                            className="aspect-3/4 w-full rounded-xs bg-(--ink-800) shadow-[0_6px_20px_rgb(0_0_0/0.5)] sm:rounded-sm lg:rounded-md"
                        />
                    ) : (
                        <Skeleton className="aspect-3/4 w-full" />
                    )}
                </span>
            );
        })}
    </span>
);

/** A shelf's first games: the best rated, the most hyped, or the most
 *  wanted. The wishlist's order is their own, so it comes from its own
 *  list. */
const useShelfGames = (shelf: Shelf, username: string) => {
    const wished = shelf === "wishlist";
    const own = useMyShelf(
        shelf,
        {
            limit: COVERS_FROM[shelf],
            ...(shelf === "backlog" && { sort: "hype" as const }),
        },
        !wished
    );
    const wishlist = useUserWishlist(
        username,
        { limit: COVERS_FROM.wishlist },
        wished
    );
    const entries = wished ? wishlist.data?.data : own.data?.data;
    return entries?.flatMap((entry) => entry.game ?? []);
};

const Tile = ({
    shelf,
    username,
    count,
}: {
    shelf: Shelf;
    username: string;
    /** Not known yet when missing. */
    count: number | undefined;
}) => {
    const { label } = STATUS_PRESENTATION[shelf];
    const { offer, art, at } = EMPTY[shelf];
    const empty = count === 0;
    const games = useShelfGames(shelf, username);
    const own = shelfArt(games ?? []);
    const figure = count === undefined ? undefined : formatCount(count);
    return (
        <Link
            to={shelfPath(username, shelf)}
            aria-label={
                empty
                    ? `${label}: ${offer}`
                    : figure
                      ? `${label} ${figure}`
                      : label
            }
            // Dark in both themes, as the art at the top of the page is.
            className={cn(
                TILE,
                "group dark bg-(--ink-900) text-content shadow-plate ring-1 ring-white/10 lift ring-inset hover:-translate-y-0.5 hover:shadow-lifted focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand active:scale-[0.98]"
            )}
        >
            {empty ? (
                <>
                    <Art
                        url={`https://images.igdb.com/igdb/image/upload/t_720p/${art}.jpg`}
                        at={at}
                    />
                    <span className="absolute top-2.5 right-2.5 grid size-7 place-items-center rounded-full bg-white/20 text-white backdrop-blur-md transition-colors group-hover:bg-action sm:size-10 lg:static lg:order-last lg:size-12">
                        <Plus className="size-4 sm:size-5.5" aria-hidden />
                    </span>
                    <span className="min-w-0">
                        <span className={cn(LABEL, "block")}>{label}</span>
                        <span className="mt-1.5 hidden max-w-[12em] font-display text-section text-balance lg:block">
                            {offer}
                        </span>
                    </span>
                </>
            ) : (
                <>
                    {own && <Art url={own} />}
                    <Fan games={games} />
                    <span className="min-w-0">
                        {figure ? (
                            <span className="block font-display text-[1.375rem] leading-none font-semibold tracking-[-0.03em] tabular-nums sm:text-[1.75rem] lg:text-[2.5rem]">
                                {figure}
                            </span>
                        ) : (
                            <Skeleton className="h-6 w-8 lg:h-10 lg:w-14" />
                        )}
                        <span
                            className={cn(
                                LABEL,
                                "mt-1.5 flex items-center gap-1.5 lg:mt-2.5"
                            )}
                        >
                            {label}
                            <ArrowRight
                                size={16}
                                aria-hidden
                                className="hidden transition-transform group-hover:translate-x-0.5 lg:block"
                            />
                        </span>
                    </span>
                </>
            )}
        </Link>
    );
};

const GRID = "grid grid-cols-3 gap-2.5 sm:gap-4 lg:gap-5";

/** Before the account itself is known: the tiles, but not yet links. */
export const ShelfTilesSkeleton = () => (
    <div aria-busy className={GRID}>
        {SHELVES.map((shelf) => (
            <div
                key={shelf}
                className={cn(TILE, "bg-surface-raised shadow-plate")}
            >
                <Fan games={undefined} />
                <span>
                    <Skeleton className="h-6 w-8 lg:h-10 lg:w-14" />
                    <Skeleton className="mt-2 h-4 w-14" />
                </span>
            </div>
        ))}
    </div>
);

/** Played, Backlog and Wishlist: a few of each one's covers over its own
 *  art, how many there are, or what to put on it. */
const ShelfTiles = ({
    username,
    shelves,
}: {
    username: string;
    /** How many games on each shelf, all time. */
    shelves: Record<string, number> | undefined;
}) => (
    <nav aria-label="Your shelves" aria-busy={!shelves} className={GRID}>
        {SHELVES.map((shelf) => (
            <Tile
                key={shelf}
                shelf={shelf}
                username={username}
                count={shelves && (shelves[shelf] ?? 0)}
            />
        ))}
    </nav>
);

export default ShelfTiles;
