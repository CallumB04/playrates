import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { genreIcon } from "../../../lib/genreIcons";
import type { Genre } from "@playrates/shared";
import { cn } from "../../../lib/cn";
import Skeleton from "../../../components/ui/Skeleton";

/** The rails answer "what's popular". This answers "what am I in the mood
 *  for", which is the other half of picking a game. */
const GenreGrid = ({ genres }: { genres: Genre[] | undefined }) => {
    if (genres?.length === 0) return null;

    return (
        <section>
            <h2 className="mb-3 font-display text-section text-content">
                Browse by genre
            </h2>

            <div
                aria-busy={!genres}
                className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5"
            >
                {/* Undefined while loading: tiles of their size, so the
                    rails below don't jump when the names arrive. */}
                {!genres &&
                    Array.from({ length: 15 }, (_, i) => (
                        <div
                            key={i}
                            className="flex items-center gap-2.5 rounded-md border border-subtle bg-surface-raised px-3.5 py-3"
                        >
                            <Skeleton className="size-7 shrink-0" />
                            <Skeleton
                                className={cn("h-3", i % 3 ? "w-2/5" : "w-3/5")}
                            />
                        </div>
                    ))}
                {genres?.slice(0, 15).map((genre) => {
                    const Icon = genreIcon(genre.slug);
                    return (
                        <Link
                            key={genre.slug}
                            to={`/library?genre=${genre.slug}`}
                            className={cn(
                                "group/genre flex items-center gap-2 rounded-md border border-subtle bg-surface-raised px-3 py-3 transition-colors duration-300 sm:gap-2.5 sm:px-3.5",
                                "hover:border-strong hover:bg-surface-hover",
                                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                            )}
                        >
                            <span className="grid size-6 shrink-0 place-items-center rounded-sm bg-surface-sunken text-content-muted transition-colors duration-300 group-hover/genre:bg-brand-subtle group-hover/genre:text-brand-text sm:size-7">
                                <Icon size={14} aria-hidden />
                            </span>
                            {/* Two columns leaves ~70px for the name, so on a
                                phone it wraps and the chevron goes. */}
                            <span className="min-w-0 flex-1 text-body-sm leading-tight font-medium text-content sm:truncate sm:leading-normal">
                                {genre.name}
                            </span>
                            <ChevronRight
                                size={14}
                                aria-hidden
                                className="hidden shrink-0 text-content-muted transition-colors duration-300 group-hover/genre:text-brand-text sm:block"
                            />
                        </Link>
                    );
                })}
            </div>
        </section>
    );
};

export default GenreGrid;
