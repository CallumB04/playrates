import { useEffect, useRef, useState } from "react";
import {
    Link,
    useLocation,
    useNavigate,
    useNavigationType,
    useParams,
    useSearchParams,
} from "react-router-dom";
import { PenLine, Plus, Search } from "lucide-react";
import { hasContent, readThreadDraft } from "../../lib/drafts";
import {
    FIXED_PAGES,
    THREAD_CATEGORIES,
    TOPIC_WORDS,
    isThreadCategory,
    type ThreadSort,
} from "@playrates/shared";
import { useAuth } from "../../contexts/AuthContext";
import { useAccountForm } from "../../contexts/AccountFormContext";
import {
    useLatestReplies,
    usePatchNotes,
    useTalkedAboutGames,
    useThreads,
    useTrendingThreads,
} from "../../hooks/queries/useCommunity";
import { useGame } from "../../hooks/queries/useGames";
import { usePagination } from "../../hooks/usePagination";
import { usePageMeta } from "../../hooks/usePageMeta";
import { useUrlSearchTerm } from "../../hooks/useUrlSearchTerm";
import { SearchInput } from "../../components/ui/Input";
import PageHeader from "../../components/ui/PageHeader";
import Button from "../../components/ui/Button";
import EmptyPlate from "../../components/ui/EmptyPlate";
import Pagination from "../../components/ui/Pagination";
import Dropdown from "../../components/ui/Dropdown";
import SegmentedChoice from "../../components/ui/SegmentedChoice";
import Skeleton, { TextSkeleton } from "../../components/ui/Skeleton";
import SiteLeaderboard from "../../components/community/SiteLeaderboard";
import CommunityPulse from "../../components/community/CommunityPulse";
import PopularLists from "../../components/lists/PopularLists";
import MostLovedGaming25s from "../../components/gaming25/MostLovedGaming25s";
import FilterPill from "../../components/community/FilterPill";
import GameCover from "../../components/game/GameCover";
import ProfilePicture from "../../components/ProfilePicture";
import { useProfile } from "../../hooks/queries/useProfiles";
import { THREADS_HASH, newThreadPath } from "../../components/community/paths";
import { cn } from "../../lib/cn";
import NotFoundPage from "../NotFoundPage";
import { InviteCard } from "../../components/progress/Invite";
import Doors from "./components/Doors";
import ThreadRow from "./components/ThreadRow";
import TrendingTop, { TrendingTopSkeleton } from "./components/TrendingTop";

const PER_PAGE = 20;

const SORTS: { value: ThreadSort; label: string }[] = [
    { value: "active", label: "Active" },
    { value: "new", label: "New" },
];

const CATEGORIES = [
    { value: "", label: "All" },
    ...THREAD_CATEGORIES.map((value) => ({
        value,
        label: TOPIC_WORDS[value].name,
    })),
];

/**
 * Every thread in one place, narrowed by a filter. Each category also has an
 * address of its own, /community/topic/:topic, for search engines and links
 * from outside: the same page with the filter already set.
 */
const CommunityPage = () => {
    const { topic: topicParam } = useParams();
    const ownPage = isThreadCategory(topicParam) ? topicParam : undefined;
    const topicWords = ownPage && TOPIC_WORDS[ownPage];
    const unknownTopic = !!topicParam && !ownPage;
    // Its effect runs after the not-found page's, so it says the same.
    usePageMeta(
        unknownTopic
            ? { title: "Page not found", noindex: true }
            : {
                  title: topicWords ? topicWords.name : "Community",
                  // The server's words for the page, so the two agree.
                  description: topicWords
                      ? topicWords.description
                      : FIXED_PAGES["/community"]?.description,
              }
    );
    const navigate = useNavigate();
    const { user } = useAuth();
    const { openSignup } = useAccountForm();

    const [params, setParams] = useSearchParams();
    const gameId = Number(params.get("game")) || undefined;
    const participant = params.get("user") || undefined;
    const filter = params.get("topic");
    const category =
        ownPage ??
        (isThreadCategory(filter) ? filter : gameId ? "games" : undefined);
    const categoryName = category && TOPIC_WORDS[category].name;
    const sort: ThreadSort = params.get("sort") === "new" ? "new" : "active";
    const page = Math.max(1, Number(params.get("page")) || 1);

    const update = (next: Record<string, string | null>) =>
        setParams(
            (current) => {
                const merged = new URLSearchParams(current);
                for (const [key, value] of Object.entries(next)) {
                    if (value === null) merged.delete(key);
                    else merged.set(key, value);
                }
                return merged;
            },
            { replace: true }
        );

    /* Always on /community, even from a category's own address, so All is
       never a different page. A step in history, so Back undoes it. */
    const showCategory = (next: string) => {
        const merged = new URLSearchParams(params);
        for (const key of ["topic", "game", "page"]) merged.delete(key);
        if (next) merged.set("topic", next);
        navigate({ pathname: "/community", search: merged.toString() });
    };

    const {
        term,
        setTerm,
        value: q,
    } = useUrlSearchTerm("q", { alsoClear: ["page"] });

    const { data: threads, isLoading } = useThreads({
        gameId,
        topic: category,
        participant,
        q,
        sort,
        page,
        limit: PER_PAGE,
    });
    // Three, not one: the same list the home page shows, from the same cache.
    const { data: trending, isLoading: trendingLoading } =
        useTrendingThreads(3);
    const { data: patchNotes } = usePatchNotes();

    /* A link to one category (the menu's, a thread's) is to its threads,
       which start below trending. Not on Back, which returns to where the
       page was left; and once trending has its height. */
    const list = useRef<HTMLElement>(null);
    const { hash, key } = useLocation();
    const arrived = useNavigationType() !== "POP" && hash === THREADS_HASH;
    useEffect(() => {
        if (arrived && !trendingLoading)
            list.current?.scrollIntoView({ block: "start" });
    }, [arrived, key, trendingLoading]);

    const { data: talkedAbout } = useTalkedAboutGames(5);
    const { data: latestReplies } = useLatestReplies(4);
    const { data: game } = useGame(gameId);
    const { data: person } = useProfile(participant);

    const pagination = usePagination({
        total: threads?.meta.total ?? 0,
        perPage: PER_PAGE,
        page,
        onPageChange: (next) =>
            update({ page: next > 1 ? String(next) : null }),
    });

    const startThread = () =>
        user
            ? navigate(
                  newThreadPath(
                      gameId,
                      category === "games" ? undefined : category
                  )
              )
            : openSignup();

    const [kept] = useState(readThreadDraft);
    const draft = user && kept && hasContent(kept) ? kept : null;

    // The whole site's, whatever the list under it is narrowed to.
    const trends = trending ?? [];
    const quiet = !trendingLoading && trends.length === 0;
    const rows = threads?.data ?? [];

    if (unknownTopic) return <NotFoundPage />;

    return (
        <div className={cn("flex flex-col gap-9", !quiet && "lg:gap-20")}>
            {quiet ? (
                <PageHeader title="Community" />
            ) : (
                <h1 className="sr-only">Community</h1>
            )}
            {trendingLoading && <TrendingTopSkeleton />}
            {trends.length > 0 && <TrendingTop threads={trends} />}

            {/* One column that may shrink: left to size itself, the column took
                its widest child's width and ran 10px past a 375px screen. */}
            <div className="grid grid-cols-1 items-start gap-9 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-14">
                <div className="flex min-w-0 flex-col gap-9">
                    <Doors
                        notes={patchNotes}
                        invite
                        className="flex lg:hidden"
                    />

                    <section
                        ref={list}
                        className="flex scroll-mt-24 flex-col gap-5"
                    >
                        <div className="flex items-center justify-between gap-3">
                            <h2 className="font-display text-section text-content">
                                Threads
                            </h2>
                            <Button
                                variant={quiet ? "primary" : "secondary"}
                                onClick={startThread}
                            >
                                <Plus size={16} aria-hidden />
                                Start a thread
                            </Button>
                        </div>
                        {/* An unfinished thread is easier to come back to when
                            it's pointed at, right where a new one starts. */}
                        {draft && (
                            <Link
                                to="/community/new"
                                className="-mt-3 inline-flex min-h-11 max-w-full items-center gap-1.5 self-end text-label text-brand-text hover:underline sm:min-h-0"
                            >
                                <PenLine
                                    size={13}
                                    aria-hidden
                                    className="shrink-0"
                                />
                                <span className="shrink-0">
                                    Finish your draft
                                </span>
                                {draft.title.trim() && (
                                    <span className="truncate text-content-muted">
                                        “{draft.title.trim()}”
                                    </span>
                                )}
                            </Link>
                        )}

                        <div className="flex flex-wrap gap-2 sm:gap-3">
                            <div className="relative min-w-0 flex-1 max-sm:basis-full">
                                <Search
                                    size={16}
                                    aria-hidden
                                    className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-content-secondary"
                                />
                                <SearchInput
                                    aria-label="Search threads"
                                    placeholder="Search threads"
                                    value={term}
                                    onChange={(event) =>
                                        setTerm(event.target.value)
                                    }
                                />
                            </div>
                            <Dropdown
                                lead="Category"
                                aria-label={`Category: ${categoryName ?? "All"}`}
                                options={CATEGORIES}
                                value={category ?? ""}
                                onChange={showCategory}
                                className="min-w-0 max-sm:flex-1 sm:w-56 max-sm:[&>button]:h-full"
                                menuClassName="w-60"
                            />
                            <SegmentedChoice
                                segments={SORTS}
                                value={sort}
                                onChange={(next) =>
                                    update({
                                        sort: next === "new" ? "new" : null,
                                        page: null,
                                    })
                                }
                                label="Sort threads"
                            />
                        </div>

                        {(gameId || participant) && (
                            <div className="flex flex-wrap items-center gap-2">
                                {gameId && (
                                    <FilterPill
                                        leading={
                                            <GameCover
                                                coverUrl={
                                                    game?.coverUrl ?? null
                                                }
                                                title={game?.title ?? ""}
                                            />
                                        }
                                        label={game?.title ?? "One game"}
                                        to={`/game/${gameId}`}
                                        clearLabel={`Clear the ${game?.title ?? "game"} filter and show every thread`}
                                        onClear={() =>
                                            update({ game: null, page: null })
                                        }
                                    />
                                )}
                                {participant && (
                                    <FilterPill
                                        leading={
                                            <ProfilePicture
                                                variant="nav"
                                                file={person?.avatarUrl ?? ""}
                                                username={participant}
                                                accent={person?.accent}
                                                link={false}
                                            />
                                        }
                                        label={`${person?.username ?? participant}’s threads`}
                                        to={`/user/${encodeURIComponent(participant)}`}
                                        clearLabel={`Clear the ${participant} filter and show every thread`}
                                        onClear={() =>
                                            update({ user: null, page: null })
                                        }
                                    />
                                )}
                            </div>
                        )}

                        {isLoading ? (
                            <div
                                aria-busy
                                className="flex flex-col gap-10 pt-2"
                            >
                                {[0, 1, 2, 3].map((i) => (
                                    <div
                                        key={i}
                                        className="flex gap-4 sm:gap-7"
                                    >
                                        <div className="flex flex-1 flex-col gap-4">
                                            <Skeleton className="h-8 w-40" />
                                            <TextSkeleton lines={3} />
                                        </div>
                                        <Skeleton className="aspect-3/4 w-[84px] shrink-0 sm:w-[120px]" />
                                    </div>
                                ))}
                            </div>
                        ) : rows.length === 0 ? (
                            <EmptyPlate
                                title={q ? "No matches" : "No threads yet"}
                                body={
                                    q
                                        ? `Nothing matches "${q}". Try fewer or different words.`
                                        : participant
                                          ? "No threads from them yet."
                                          : gameId
                                            ? "No threads about this game yet."
                                            : category
                                              ? "No threads here yet. Start the first one."
                                              : "No threads yet. Pick a game and start one."
                                }
                                action={
                                    <Button
                                        variant="secondary"
                                        onClick={startThread}
                                    >
                                        Start a thread
                                    </Button>
                                }
                            />
                        ) : (
                            <div className="flex flex-col gap-10 pt-2 lg:gap-12">
                                {rows.map((thread) => (
                                    <ThreadRow
                                        key={thread.id}
                                        thread={thread}
                                    />
                                ))}
                            </div>
                        )}

                        <Pagination pagination={pagination} />
                    </section>
                </div>

                {/* Beside the list from lg; on a phone, after it. */}
                <aside className="flex min-w-0 flex-col gap-4">
                    <Doors notes={patchNotes} className="hidden lg:flex" />
                    <InviteCard className="max-lg:hidden" />
                    <SiteLeaderboard />
                    <CommunityPulse
                        games={talkedAbout ?? []}
                        replies={latestReplies ?? []}
                    />
                    <PopularLists />
                    <MostLovedGaming25s />
                </aside>
            </div>
        </div>
    );
};

export default CommunityPage;
