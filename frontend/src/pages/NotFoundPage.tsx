import { Link } from "react-router-dom";
import { buttonClass } from "../components/ui/buttonClass";
import GameTile from "../components/game/GameTile";
import BrandPattern from "../components/ui/BrandPattern";
import { TileSkeleton } from "../components/ui/Skeleton";
import { useGames, usePlatforms } from "../hooks/queries/useGames";
import { usePageMeta } from "../hooks/usePageMeta";
import { libraryFoot } from "./LibraryPage/lib/libraryFoot";

/** The apology, then the week's most-logged underneath. */
const NotFoundPage = () => {
    usePageMeta({ title: "Page not found", noindex: true });

    const { data: popular, isLoading } = useGames({
        sort: "logged",
        limit: 7,
        count: false,
    });
    const { data: platforms } = usePlatforms();

    return (
        <div className="flex flex-col gap-10">
            <section className="relative isolate overflow-hidden rounded-lg border border-subtle bg-surface-raised px-6 pt-36 pb-10 shadow-plate sm:px-10 sm:py-14">
                {/* A band along the top on a phone; beside the words from
                    sm, coming in where they end. */}
                <div
                    aria-hidden
                    className="absolute inset-x-0 top-0 -z-10 h-28 sm:left-1/3 sm:h-full sm:[mask-image:linear-gradient(to_right,transparent,black_45%)]"
                >
                    <BrandPattern cell={56} />
                </div>
                <h1 className="font-display text-title text-content">
                    Page not found
                </h1>
                <p className="mt-2.5 max-w-[46ch] text-body text-content-secondary">
                    The link may be out of date, or the page may have moved.
                </p>
                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                    <Link
                        to="/library"
                        className={buttonClass("primary", "w-full sm:w-auto")}
                    >
                        Browse the library
                    </Link>
                    <Link
                        to="/"
                        className={buttonClass("ghost", "w-full sm:w-auto")}
                    >
                        Back to home
                    </Link>
                </div>
            </section>

            <section>
                <header className="mb-4 flex items-baseline gap-3 border-b border-subtle pb-2.5">
                    <h2 className="font-display text-section text-content">
                        Most logged
                    </h2>
                </header>
                {/* Six on a phone: a seventh sat alone in its row. */}
                <div className="grid grid-cols-3 gap-x-3.5 gap-y-4 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-7 max-sm:[&>:nth-child(7)]:hidden">
                    {isLoading
                        ? Array.from({ length: 7 }, (_, i) => (
                              <TileSkeleton key={i} />
                          ))
                        : (popular?.data ?? []).map((game) => (
                              <GameTile
                                  key={game.id}
                                  gameId={game.id}
                                  title={game.title}
                                  coverUrl={game.coverUrl}
                                  platformSlugs={game.platforms}
                                  platforms={platforms ?? []}
                                  footValue={libraryFoot(game, "logged").value}
                                  narrowFoot
                              />
                          ))}
                </div>
            </section>
        </div>
    );
};

export default NotFoundPage;
