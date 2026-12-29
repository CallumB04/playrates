import { Link } from "react-router-dom";
import { hubPath, type Game, type GameShelfKey } from "@playrates/shared";
import GameRail, { RailFrame } from "../../../components/game/GameRail";
import { useTileActions } from "../../../components/game/useTileActions";
import { useGameShelves } from "../../../hooks/queries/useGames";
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
        arrowsClassName="sm:hidden"
        // Two rows that scroll as one on a phone, each tile as wide as the
        // covers below.
        className="grid auto-cols-[136px] grid-flow-col grid-rows-2 gap-x-4 gap-y-3 sm:grid-flow-row sm:grid-cols-4 sm:grid-rows-none sm:gap-3.5 lg:gap-5"
    >
        {GENRES.map(({ slug, name, art }, i) => (
            <Link
                key={slug}
                to={hubPath({ kind: "genre", slug, name })}
                className="group relative isolate block aspect-[16/10] snap-start overflow-hidden rounded-md bg-surface-media shadow-cover lift hover:-translate-y-0.5 hover:shadow-cover-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand sm:aspect-[16/9] sm:focus-visible:outline-offset-2"
            >
                <img
                    src={artUrl("screenshot_med", art)}
                    srcSet={`${artUrl("screenshot_med", art)} 569w, ${artUrl("screenshot_big", art)} 889w`}
                    sizes="(min-width: 64rem) 270px, 170px"
                    alt=""
                    decoding="async"
                    // Six are in sight on a phone; the rest wait their turn.
                    loading={i < 6 ? "eager" : "lazy"}
                    className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 motion-reduce:transition-none"
                />
                <span className="absolute inset-0 bg-linear-to-t from-black/85 via-black/20 to-transparent" />
                <span className="absolute inset-x-3 bottom-2.5 font-display text-name text-content-on-media lg:inset-x-4 lg:bottom-3 lg:text-heading">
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
                    />
                ))
            )}
        </>
    );
};

export default LibraryBrowse;
