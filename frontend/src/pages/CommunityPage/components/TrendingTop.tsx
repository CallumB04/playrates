import { useState } from "react";
import { Link } from "react-router-dom";
import { Flame } from "lucide-react";
import type { TrendingThread } from "@playrates/shared";
import ContributorStack from "../../../components/community/ContributorStack";
import { subjectLabel, threadPath } from "../../../components/community/paths";
import GameCover from "../../../components/game/GameCover";
import { buttonClass } from "../../../components/ui/buttonClass";
import Skeleton from "../../../components/ui/Skeleton";
import { cn } from "../../../lib/cn";
import HeroArt from "../../HomePage/components/HeroArt";
import { toneFor } from "../../HomePage/lib/heroArt";
import { trendingArt } from "../lib/trendingArt";
import { unbroken } from "../lib/unbroken";
import MessageCount from "./MessageCount";

/* The same height whichever thread is up, so moving between them moves
   nothing under them. */
const FRAME =
    "flex flex-col justify-end text-content tall:min-h-[404px] lg:tall:min-h-[396px]";
const COVER =
    "aspect-3/4 w-[112px] shrink-0 rounded-md lg:w-[200px] lg:rounded-lg";
const ART = "h-[620px]";
const METAL: Record<number, string> = {
    1: "text-medal-gold",
    2: "text-medal-silver",
    3: "text-medal-bronze",
};

/** The fortnight's busiest threads across the top, one at a time on its
 *  game's art, each marked with its place. */
const TrendingTop = ({ threads }: { threads: TrendingThread[] }) => {
    const [at, setAt] = useState(0);
    const top = threads[at] ?? threads[0];
    if (!top) return null;
    const { cover, art } = trendingArt(top);

    return (
        <section
            aria-label="Trending"
            className={cn(FRAME, toneFor(art) === "dark" && "dark")}
        >
            <HeroArt gentle game={art} className={ART} />
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:gap-10">
                <div className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] items-end gap-x-4 gap-y-4 lg:gap-x-8 lg:gap-y-5">
                    <GameCover
                        key={top.id}
                        coverUrl={cover}
                        title={subjectLabel(top.subject)}
                        priority
                        className={cn(
                            COVER,
                            "shadow-[0_18px_44px_rgb(0_0_0/0.45)] lg:row-span-2"
                        )}
                    />
                    <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-body font-semibold lg:text-heading">
                            <Flame
                                size={18}
                                aria-hidden
                                className="fill-current text-flame"
                            />
                            #{top.rank} trending
                        </p>
                        <h2 className="mt-2 line-clamp-4 max-w-[26ch] pb-[0.12em] font-display text-section text-pretty lg:mt-3 lg:text-title lg:leading-[1.12]">
                            <Link
                                to={threadPath(top.id)}
                                className="hover:text-brand-text"
                            >
                                {unbroken(top.title)}
                            </Link>
                        </h2>
                        <div className="mt-2.5 flex items-center gap-3 lg:mt-4">
                            <ContributorStack
                                contributors={top.contributors}
                                total={top.contributorCount}
                            />
                            <MessageCount
                                count={top.messageCount}
                                className="text-content"
                            />
                        </div>
                    </div>
                    <Link
                        to={threadPath(top.id)}
                        className={buttonClass(
                            "primary",
                            "relative col-span-2 w-full lg:col-span-1 lg:col-start-2 lg:w-52",
                            "lg"
                        )}
                    >
                        View thread
                    </Link>
                </div>
                {threads.length > 1 && (
                    <div className="flex flex-col gap-2 lg:gap-3">
                        <h3 className="font-display text-name lg:text-heading">
                            Trending posts
                        </h3>
                        <ul className="flex gap-1 lg:gap-4">
                            {threads.map((thread, i) => (
                                <li key={thread.id} className="min-w-0 flex-1">
                                    <button
                                        type="button"
                                        aria-label={`#${thread.rank} trending: ${thread.title}`}
                                        aria-pressed={i === at}
                                        onClick={() => setAt(i)}
                                        className={cn(
                                            "group flex w-full cursor-pointer items-center gap-1.5 rounded-md p-1.5 text-left focus-visible:outline-2 focus-visible:outline-brand lg:w-[104px] lg:flex-col lg:gap-2.5 lg:p-0 lg:focus-visible:outline-offset-4",
                                            i === at && "max-lg:bg-content/12"
                                        )}
                                    >
                                        <GameCover
                                            coverUrl={trendingArt(thread).cover}
                                            title=""
                                            sizes="104px"
                                            className={cn(
                                                "aspect-3/4 w-8 shrink-0 rounded-xs transition-opacity lg:w-full lg:rounded-md",
                                                i === at
                                                    ? "lg:ring-3 lg:ring-brand"
                                                    : "opacity-75 group-hover:opacity-100"
                                            )}
                                        />
                                        {/* The top three in the medals'
                                            metals. */}
                                        <span
                                            className={cn(
                                                "font-display text-heading leading-none lg:text-section",
                                                METAL[thread.rank] ??
                                                    "text-content-secondary"
                                            )}
                                        >
                                            #{thread.rank}
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        </section>
    );
};

/** Its shape while it loads, so what's under it starts where it will be. */
export const TrendingTopSkeleton = () => (
    <div aria-busy className={cn("dark", FRAME)}>
        <HeroArt game={undefined} waiting className={ART} />
        <div className="flex items-end gap-4 max-lg:mb-[142px] lg:gap-8">
            <Skeleton className={COVER} />
            <div className="flex min-w-0 flex-1 flex-col gap-3 pb-2">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-7 w-full max-w-[420px]" />
                <Skeleton className="h-7 w-2/3 max-w-[300px]" />
            </div>
        </div>
    </div>
);

export default TrendingTop;
