import { useEffect, useMemo, useRef, useState } from "react";
import { FileSpreadsheet, RefreshCw, Search } from "lucide-react";
import { SiSteam } from "@icons-pack/react-simple-icons";
import { useQueryClient } from "@tanstack/react-query";
import type { Game, OnboardingList } from "@playrates/shared";
import GameCover from "../../../components/game/GameCover";
import Button from "../../../components/ui/Button";
import { SearchInput } from "../../../components/ui/Input";
import Skeleton from "../../../components/ui/Skeleton";
import { useSteamAvailable } from "../../../components/steam/useSteamAvailable";
import { useNotify } from "../../../contexts/NotificationContext";
import { saveErrorMessage } from "../../../lib/saveErrors";
import { formatCount } from "../../../lib/format";
import CoverTap, { type CoverGame } from "../components/CoverTap";
import { Go, Split, Step, Title } from "../components/Step";
import { useJourney } from "../lib/journeyContext";
import { useGameSearch, useWelcomeGames } from "../lib/useWelcomeGames";
import { useWelcomeShelf } from "../lib/useWelcomeShelf";
import ImportStep from "./ImportStep";

const WORDS: Record<OnboardingList, { title: string; lead: string | null }> = {
    played: { title: "What have you played?", lead: "Tap any you’ve played." },
    backlog: { title: "What’s waiting to be played?", lead: null },
    wishlist: {
        title: "Which ones look good?",
        lead: "Your wishlist keeps them until you’re ready.",
    },
};

const TRAY = 6;
const GRID = "grid grid-cols-3 content-start gap-3.5 lg:grid-cols-5 lg:gap-4";

const addLabel = (list: OnboardingList, count: number): string => {
    if (list === "wishlist") {
        return count
            ? `Add ${formatCount(count)} to my wishlist`
            : "Add to my wishlist";
    }
    return count === 0
        ? "Add games"
        : `Add ${formatCount(count)} ${count === 1 ? "game" : "games"}`;
};

/**
 * A wall of covers to tap, and a search for the rest. Nothing is saved until
 * the button is pressed; one that doesn't save stays picked, to try again.
 */
const PickStep = ({ list }: { list: OnboardingList }) => {
    const { next, genres, importing, openImport } = useJourney();
    const shelf = useWelcomeShelf(list);
    const notify = useNotify();
    const client = useQueryClient();
    const steam = useSteamAvailable();

    const [text, setText] = useState("");
    const [set, setSet] = useState(1);
    const [chosen, setChosen] = useState<Game[]>([]);
    const [dropped, setDropped] = useState<number[]>([]);
    // Picked from a search, so they'd vanish from the wall once it's cleared.
    const [found, setFound] = useState<Game[]>([]);
    const [saving, setSaving] = useState(false);
    const [failed, setFailed] = useState(false);

    const wall = useWelcomeGames(list, list === "wishlist" ? genres : [], set);
    const search = useGameSearch(text);

    const onShelf = useMemo(
        () => new Map(shelf.games.map((p) => [p.game.id, p])),
        [shelf.games]
    );
    const isChosen = (id: number) => chosen.some((g) => g.id === id);
    const isPicked = (id: number) =>
        isChosen(id) ||
        (!dropped.includes(id) &&
            (onShelf.has(id) || shelf.standing(id) === "on"));

    const tap = (game: CoverGame & Partial<Game>) => {
        setFailed(false);
        if (isChosen(game.id)) {
            setChosen((was) => was.filter((g) => g.id !== game.id));
        } else if (onShelf.has(game.id)) {
            setDropped((was) =>
                was.includes(game.id)
                    ? was.filter((id) => id !== game.id)
                    : [...was, game.id]
            );
        } else {
            setChosen((was) => [...was, game as Game]);
            if (search.searching) {
                setFound((was) => [
                    game as Game,
                    ...was.filter((g) => g.id !== game.id),
                ]);
            }
        }
    };

    // Theirs first, then the ones to choose from, with none shown twice.
    const shown: (CoverGame & Partial<Game>)[] = search.searching
        ? search.games
        : (() => {
              const known = new Set(wall.games.map((g) => g.id));
              const theirs = [
                  ...found,
                  ...shelf.games
                      .map((p) => p.game)
                      .filter((g) => !found.some((f) => f.id === g.id)),
              ].filter((g) => !known.has(g.id));
              return [
                  ...theirs,
                  ...wall.games.filter((g) => shelf.standing(g.id) !== "past"),
              ];
          })();

    const kept = shelf.games.filter((p) => !dropped.includes(p.game.id));
    // One just saved is on the shelf a moment before it stops being chosen.
    const covers = [
        ...kept.map((p) => p.game).filter((g) => !isChosen(g.id)),
        ...chosen,
    ].slice(-TRAY);

    const save = async () => {
        const gone = shelf.games.filter((p) => dropped.includes(p.game.id));
        setSaving(true);
        const [refused, stuck] = [
            await shelf.add(chosen),
            await shelf.takeOff(gone),
        ];
        setSaving(false);
        setChosen(refused.map((r) => r.item));
        setDropped(stuck.map((r) => r.item.game.id));
        const problem = refused[0] ?? stuck[0];
        if (!problem) {
            /* The pictures offered next come from these games, so they're
               asked for once the last of them is in. */
            void client.invalidateQueries({
                queryKey: ["onboarding", "backgrounds"],
            });
            next();
            return;
        }
        setFailed(true);
        notify(
            saveErrorMessage(
                problem.error,
                refused.length > 1
                    ? `${refused.length} games didn’t save. Try again.`
                    : "That didn’t save. Try again."
            ),
            "error"
        );
    };

    // More as they near the foot of the wall.
    const foot = useRef<HTMLDivElement>(null);
    const wallMore = useRef<() => void>(() => {});
    useEffect(() => {
        wallMore.current = () => {
            if (wall.more && !search.searching) wall.loadMore();
        };
    });
    useEffect(() => {
        const end = foot.current;
        if (!end || typeof IntersectionObserver === "undefined") return;
        const watch = new IntersectionObserver(
            ([entry]) => entry.isIntersecting && wallMore.current(),
            { rootMargin: "600px" }
        );
        watch.observe(end);
        return () => watch.disconnect();
        // A new set is a shorter wall: its foot is looked at afresh.
    }, [set, wall.games.length, importing]);

    if (importing) return <ImportStep source={importing} list={list} />;

    const ready = chosen.length > 0 || kept.length > 0;
    const go = (
        <Go onClick={() => void save()} disabled={!ready || saving}>
            {saving
                ? "Adding…"
                : failed
                  ? "Try again"
                  : chosen.length === 0 && ready
                    ? "Continue"
                    : addLabel(list, chosen.length)}
        </Go>
    );
    const { title, lead } = WORDS[list];
    const loading = search.searching
        ? search.loading || (search.none && search.lookingFurther)
        : wall.loading;
    const failedToLoad = search.searching ? search.failed : wall.failed;

    return (
        <Step foot={go}>
            <Split
                action={
                    <div className="flex flex-col gap-5">
                        {covers.length > 0 && (
                            <div aria-hidden className="flex gap-2">
                                {covers.map((game) => (
                                    <GameCover
                                        key={game.id}
                                        coverUrl={game.coverUrl}
                                        title=""
                                        sizes="48px"
                                        className="wlc-pop aspect-3/4 w-12 rounded-xs"
                                    />
                                ))}
                            </div>
                        )}
                        {go}
                    </div>
                }
                side={
                    <>
                        <Title
                            className="group-data-keyboard/frame:max-lg:sr-only"
                            lead={
                                lead && (
                                    <span
                                        className={
                                            list === "played"
                                                ? "hidden lg:inline"
                                                : undefined
                                        }
                                    >
                                        {lead}
                                    </span>
                                )
                            }
                        >
                            {title}
                        </Title>
                        <div className="flex flex-col gap-4 pt-4 pb-4 lg:gap-5 lg:pt-8">
                            <div className="relative">
                                <SearchInput
                                    value={text}
                                    onChange={(e) => setText(e.target.value)}
                                    placeholder="Search for a game"
                                    aria-label="Search for a game"
                                    autoComplete="off"
                                    enterKeyHint="search"
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter")
                                            e.currentTarget.blur();
                                    }}
                                    className="min-h-12"
                                />
                                <Search
                                    size={16}
                                    aria-hidden
                                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-content-muted"
                                />
                            </div>
                            {list === "wishlist" ? (
                                !search.searching && (
                                    <Button
                                        variant="secondary"
                                        onClick={() => setSet(wall.nextSet)}
                                        className="max-lg:min-h-12 max-lg:w-full group-data-keyboard/frame:max-lg:hidden lg:self-start"
                                    >
                                        <RefreshCw size={16} aria-hidden />
                                        Show me others
                                    </Button>
                                )
                            ) : (
                                <div
                                    role="group"
                                    aria-label="Import from"
                                    className="group-data-keyboard/frame:max-lg:hidden"
                                >
                                    <p
                                        aria-hidden
                                        className="mb-2 text-body-sm text-content-secondary"
                                    >
                                        Import from
                                    </p>
                                    <div className="flex gap-3 *:min-h-12 *:flex-1">
                                        {steam && (
                                            <Button
                                                variant="secondary"
                                                onClick={() =>
                                                    openImport("steam")
                                                }
                                            >
                                                <SiSteam
                                                    size={18}
                                                    aria-hidden
                                                />
                                                Steam
                                            </Button>
                                        )}
                                        <Button
                                            variant="secondary"
                                            onClick={() => openImport("sheet")}
                                        >
                                            <FileSpreadsheet
                                                size={18}
                                                aria-hidden
                                            />
                                            Spreadsheet
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </>
                }
            >
                <div
                    key={search.searching ? "search" : set}
                    className="h-full overflow-y-auto overscroll-contain [mask-image:linear-gradient(to_bottom,black_calc(100%-28px),transparent)] px-4 pt-1.5 pb-8 lg:[mask-image:none] lg:pt-6 lg:pr-10 lg:pb-10 lg:pl-2"
                >
                    {failedToLoad ? (
                        <div className="flex flex-col items-start gap-3 py-6">
                            <p className="text-body text-content-secondary">
                                {search.searching
                                    ? "That search didn’t load."
                                    : "These didn’t load. You can still search for a game."}
                            </p>
                            <Button
                                variant="secondary"
                                onClick={
                                    search.searching ? search.retry : wall.retry
                                }
                            >
                                Try again
                            </Button>
                        </div>
                    ) : loading ? (
                        <div aria-busy className={GRID}>
                            {Array.from({ length: 15 }, (_, i) => (
                                <Skeleton
                                    key={i}
                                    className="aspect-3/4 rounded-md"
                                />
                            ))}
                        </div>
                    ) : (
                        <>
                            {search.searching &&
                                (search.none || search.closest) && (
                                    <p
                                        role="status"
                                        className="pb-4 text-body text-content-secondary"
                                    >
                                        {search.none
                                            ? "We couldn’t find that one."
                                            : "Nothing by that name. Did you mean one of these?"}
                                    </p>
                                )}
                            <ul className={GRID}>
                                {shown.map((game, i) => {
                                    const mine = onShelf.get(game.id);
                                    const picked = isPicked(game.id);
                                    return (
                                        <li
                                            key={game.id}
                                            className="wlc-cover"
                                            style={
                                                {
                                                    "--i": Math.min(i % 30, 14),
                                                } as React.CSSProperties
                                            }
                                        >
                                            <CoverTap
                                                game={game}
                                                list={list}
                                                picked={picked}
                                                fixed={
                                                    picked &&
                                                    !isChosen(game.id) &&
                                                    !mine?.fresh
                                                }
                                                onTap={() => tap(game)}
                                            />
                                        </li>
                                    );
                                })}
                            </ul>
                            <div ref={foot} className="h-px" />
                        </>
                    )}
                </div>
            </Split>
        </Step>
    );
};

export default PickStep;
