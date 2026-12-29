import { Link } from "react-router-dom";
import type { Game, GameShelfKey } from "@playrates/shared";
import GameRail, { RailFrame } from "../../../components/game/GameRail";
import { useTileActions } from "../../../components/game/useTileActions";
import { useGameShelves } from "../../../hooks/queries/useGames";
import { LIBRARY_SHELF } from "../lib/gamesPerPage";
import { formatHours, releaseYear } from "../../../lib/format";

/* Each genre's picture, chosen by hand from a game rated for teenagers or
   younger. Kept here so the page needn't ask for them. */
const GENRES = [
    // Uncharted 4
    { slug: "adventure", name: "Adventure", art: "qwytrspu8brvow9x9y15" },
    // Dragon Quest XI
    {
        slug: "role-playing-rpg",
        name: "Role-playing",
        art: "nayznw6sfymbpnozvbbc",
    },
    // Ori and the Will of the Wisps
    { slug: "platform", name: "Platformers", art: "sc8fwr" },
    // Portal 2
    { slug: "puzzle", name: "Puzzle", art: "i9ys3zdhph1mh3futdit" },
    // Mario Kart 8 Deluxe
    { slug: "racing", name: "Racing", art: "k25mvvrzl2ko8rnjdpz7" },
    // Civilization VI
    { slug: "strategy", name: "Strategy", art: "lkrnven77aiaaoqfz2ym" },
    // Splatoon 3
    { slug: "shooter", name: "Shooters", art: "sc9284" },
    // Stardew Valley
    { slug: "indie", name: "Indie", art: "rhxs1x9w5hf5kde2osf5" },
];

const artUrl = (size: string, id: string) =>
    `https://images.igdb.com/igdb/image/upload/t_${size}/${id}.jpg`;

const Genres = () => (
    <RailFrame
        title="Genres"
        count={GENRES.length}
        arrowsClassName="lg:hidden"
        // Two to a phone's width, on the edges the covers below keep.
        className="-mr-2 grid auto-cols-[calc((100%-0.75rem)/2)] grid-flow-col gap-3 sm:auto-cols-[calc((100%-2.5rem)/3)] sm:gap-5 lg:grid-flow-row lg:grid-cols-4"
    >
        {GENRES.map(({ slug, name, art }, i) => (
            <Link
                key={slug}
                to={`/library?genre=${slug}`}
                className="group relative isolate block aspect-[16/10] snap-start overflow-hidden rounded-md bg-surface-media shadow-cover lift hover:-translate-y-0.5 hover:shadow-cover-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand lg:aspect-[16/9] lg:focus-visible:outline-offset-2"
            >
                <img
                    src={artUrl("screenshot_med", art)}
                    srcSet={`${artUrl("screenshot_med", art)} 569w, ${artUrl("screenshot_big", art)} 889w`}
                    sizes="(min-width: 64rem) 270px, 212px"
                    alt=""
                    decoding="async"
                    // Two are in sight on a phone; the rest wait their turn.
                    loading={i < 2 ? "eager" : "lazy"}
                    className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 motion-reduce:transition-none"
                />
                <span className="absolute inset-0 bg-linear-to-t from-black/85 via-black/20 to-transparent" />
                <span className="absolute inset-x-3 bottom-2.5 font-display text-name text-content-on-media sm:inset-x-4 sm:bottom-3 sm:text-heading">
                    {name}
                </span>
            </Link>
        ))}
    </RailFrame>
);

const hours = (game: Game) => formatHours(game.timeToBeat?.normally);
const SHELVES: Record<
    GameShelfKey,
    { title: string; foot: (game: Game) => string }
> = {
    weekend: { title: "Done in a weekend", foot: hours },
    worlds: { title: "Worlds to get lost in", foot: hours },
    classics: {
        title: "Classics",
        foot: (game) => releaseYear(game.releaseDate),
    },
};

/** Ways into the library for someone with nothing in mind: the genres, then
 *  a few shelves of games that go together. */
const LibraryBrowse = () => {
    const { data: shelves, isLoading } = useGameShelves(true);
    const { actionsFor, statusFor } = useTileActions();
    return (
        <>
            <Genres />
            {isLoading ? (
                // One in place while they load, under what's on screen.
                <GameRail
                    title={SHELVES.weekend.title}
                    games={[]}
                    platforms={[]}
                    isLoading
                    columns={LIBRARY_SHELF}
                />
            ) : (
                shelves?.map(({ key, games }) => (
                    <GameRail
                        key={key}
                        title={SHELVES[key].title}
                        games={games}
                        platforms={[]}
                        isLoading={false}
                        footValueFor={SHELVES[key].foot}
                        actionsFor={actionsFor}
                        statusFor={statusFor}
                        columns={LIBRARY_SHELF}
                    />
                ))
            )}
        </>
    );
};

export default LibraryBrowse;
