import { useEffect, useRef, useState } from "react";
import {
    Link,
    useLocation,
    useNavigate,
    useNavigationType,
    useParams,
    useSearchParams,
} from "react-router-dom";
import { PenLine, Plus, Search, Users } from "lucide-react";
import { SiDiscord } from "@icons-pack/react-simple-icons";
import { DISCORD_INVITE_URL } from "../../constants/brand";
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
import { buttonClass } from "../../components/ui/buttonClass";
import { cardClass } from "../../components/ui/cardClass";
import EmptyPlate from "../../components/ui/EmptyPlate";
import Pagination from "../../components/ui/Pagination";
import Dropdown from "../../components/ui/Dropdown";
import SegmentedChoice from "../../components/ui/SegmentedChoice";
import Skeleton, { TextSkeleton } from "../../components/ui/Skeleton";
import ThreadCard from "../../components/community/ThreadCard";
import TrendingHero from "../../components/community/TrendingHero";
import SiteLeaderboard from "../../components/community/SiteLeaderboard";
import TrendingCard from "../../components/community/TrendingCard";
import PatchNotesCard from "../../components/community/PatchNotesCard";
import CommunityPulse from "../../components/community/CommunityPulse";
import PopularLists from "../../components/lists/PopularLists";
import MostLovedGaming25s from "../../components/gaming25/MostLovedGaming25s";
import FilterPill from "../../components/community/FilterPill";
import GameCover from "../../components/game/GameCover";
import ProfilePicture from "../../components/ProfilePicture";
import { useProfile } from "../../hooks/queries/useProfiles";
import { THREADS_HASH, newThreadPath } from "../../components/community/paths";
import NotFoundPage from "../NotFoundPage";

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
    const { data: patchNotes, isLoading: patchNotesLoading } = usePatchNotes();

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
    const [top, ...runnersUp] = trending ?? [];
    const rows = threads?.data ?? [];

    if (unknownTopic) return <NotFoundPage />;

    return (
        <div className="flex flex-col gap-6">
            <PageHeader
                title="Community"
                actions={
                    <>
                        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-row-reverse">
                            <Button
                                onClick={startThread}
                                className="col-span-2 w-full sm:w-auto"
                            >
                                <Plus size={16} aria-hidden />
                                Start a thread
                            </Button>
                            <a
                                href={DISCORD_INVITE_URL}
                                target="_blank"
                                rel="noreferrer noopener"
                                className={buttonClass(
                                    "secondary",
                                    "w-full whitespace-nowrap max-sm:px-2! sm:w-auto"
                                )}
                            >
                                <SiDiscord size={16} aria-hidden />
                                Join the Discord
                            </a>
                            <Link
                                to="/people"
                                className={buttonClass(
                                    "secondary",
                                    "w-full sm:w-auto"
                                )}
                            >
                                <Users size={16} aria-hidden />
                                Find people
                            </Link>
                        </div>
                        {/* An unfinished thread is easier to come back to when it's
                        pointed at, right where a new one would start. */}
                        {draft && (
                            <Link
                                to="/community/new"
                                className="inline-flex min-h-11 items-center justify-center gap-1.5 text-label text-brand-text hover:underline sm:min-h-0"
                            >
                                <PenLine size={13} aria-hidden />
                                Finish your draft
                                {draft.title.trim() && (
                                    <span className="max-w-[24ch] truncate text-content-muted">
                                        “{draft.title.trim()}”
                                    </span>
                                )}
                            </Link>
                        )}
                    </>
                }
            />

            {/* Its own height, or it lands late and pushes the page down. */}
            {patchNotesLoading && <Skeleton className="h-14.5 lg:hidden" />}
            {patchNotes && (
                <PatchNotesCard
                    summary={patchNotes}
                    variant="banner"
                    className="lg:hidden"
                />
            )}

            {/* One column that may shrink: left to size itself, the column took
                its widest child's width and ran 10px past a 375px screen. */}
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
                <div className="flex min-w-0 flex-col gap-6">
                    {/* Its outline while it loads, so the threads below
                        don't start where it's about to be. */}
                    {trendingLoading && (
                        <div
                            aria-busy
                            className={cardClass("flex gap-4 p-4 sm:p-5", {
                                padding: "none",
                            })}
                        >
                            <Skeleton className="aspect-3/4 w-16 shrink-0 sm:w-22" />
                            <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                                <Skeleton round className="h-6 w-28" />
                                <Skeleton className="h-3 w-24" />
                                <TextSkeleton lines={2} />
                            </div>
                        </div>
                    )}
                    {top && (
                        <div className="flex flex-col gap-3">
                            <TrendingHero thread={top} />
                            {runnersUp.length > 0 && (
                                <div className="grid gap-3 sm:grid-cols-2">
                                    {runnersUp.map((thread, i) => (
                                        <TrendingCard
                                            key={thread.id}
                                            thread={thread}
                                            tone={i === 0 ? "info" : "success"}
                                        />
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    <section
                        ref={list}
                        className="flex scroll-mt-24 flex-col gap-3"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex min-w-0 flex-wrap items-center gap-2">
                                <h2 className="font-display text-section text-content">
                                    Threads
                                </h2>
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

                        <div className="flex flex-col gap-2 sm:flex-row">
                            <div className="relative min-w-0 flex-1">
                                <Search
                                    size={15}
                                    aria-hidden
                                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-content-muted"
                                />
                                <SearchInput
                                    aria-label="Search threads"
                                    placeholder="Search threads and messages"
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
                                className="shrink-0 sm:w-68"
                            />
                        </div>

                        {isLoading ? (
                            <TextSkeleton lines={8} />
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
                                    // The header's button is the primary one.
                                    <Button
                                        variant="secondary"
                                        onClick={startThread}
                                    >
                                        Start a thread
                                    </Button>
                                }
                            />
                        ) : (
                            <div
                                className={cardClass(
                                    "stagger divide-y divide-subtle overflow-hidden p-1",
                                    { padding: "none" }
                                )}
                            >
                                {rows.map((thread) => (
                                    <ThreadCard
                                        key={thread.id}
                                        thread={thread}
                                        nameSubject={
                                            !category || category === "games"
                                        }
                                    />
                                ))}
                            </div>
                        )}

                        <Pagination pagination={pagination} />
                    </section>
                </div>

                {/* Beside the list from lg; on a phone, after it, where the
                    patch notes are already the banner at the top. */}
                <aside className="flex flex-col gap-4">
                    {patchNotesLoading && (
                        <Skeleton className="hidden h-55.5 lg:block" />
                    )}
                    {patchNotes && (
                        <PatchNotesCard
                            summary={patchNotes}
                            variant="aside"
                            className="hidden lg:block"
                        />
                    )}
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
