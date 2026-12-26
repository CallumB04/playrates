import type { ReactNode } from "react";
import {
    useCallback,
    useEffect,
    useId,
    useMemo,
    useRef,
    useState,
} from "react";
import { Check, Dices, ListPlus, Play, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import type { PickCandidate } from "@playrates/shared";
import { fetchPickPool } from "../../api";
import { queryKeys } from "../../api/queryKeys";
import { useNotify } from "../../contexts/NotificationContext";
import { useLogMutations } from "../../hooks/queries/useGameLogs";
import { usePlatformSystems } from "../../hooks/queries/useGames";
import { useMyLists } from "../../hooks/queries/useLists";
import { usePrefersReducedMotion } from "../../hooks/usePrefersReducedMotion";
import { cn } from "../../lib/cn";
import { releaseYear, todayIsoDate } from "../../lib/format";
import { onPlatforms, poolPlatforms } from "../../lib/pickNext/onPlatforms";
import { systemOptions } from "../../lib/platformIcons";
import { pickGame, reelOf } from "../../lib/pickNext/pick";
import { accentHue, avatarGradient } from "../../lib/profileAccent";
import CoverGrid from "../game/CoverGrid";
import GameCover from "../game/GameCover";
import HypeFlames from "../gamelog/HypeFlames";
import Button from "../ui/Button";
import Dropdown from "../ui/Dropdown";
import Popup from "../ui/Popup";
import PickReel from "./PickReel";
import GameCount from "./GameCount";
import { onPlayingMessage, sourceLine } from "./pickCopy";
import { MAX_LISTS } from "./maxLists";
import { useListPools } from "./useListPools";
import { primeTicks } from "../../lib/pickNext/reelSound";

/** Covers before the pick and after it: enough for five seconds of
 *  spinning, and a few past the marker as it stops. */
const REEL_BEFORE = 44;
const REEL_AFTER = 6;

/** Covers at the reel's start, shown standing while it waits: the spin
 *  sets off from the same ones, so nothing jumps when it starts. */
const LEAD = 8;

/** A spin, and where it stopped: "landed" when it was put straight on
 *  the pick, with reduced motion or one game to pick from. */
interface Run {
    reel: PickCandidate[];
    landAt: number;
    spin: number;
    mode: "spin" | "landed";
}

type Step =
    | { kind: "setup" }
    | { kind: "lists" }
    | ({ kind: "spin" } & Run)
    | ({ kind: "result" } & Run);

/** One of what's in the draw: its covers, its name, how many games it
 *  brings and, for a list, a way to take it out. */
const TILE =
    "flex min-w-0 items-center gap-3.5 rounded-md border border-subtle bg-surface-sunken/50 p-2.5 pr-3";

/** A shelf's or a list's colour, a small square beside its name, as the
 *  home page's shelves have it. */
const Swatch = ({
    colour,
    className,
}: {
    colour?: string | null;
    className?: string;
}) => (
    <span
        aria-hidden
        className={cn("size-2.5 shrink-0 rounded-[3px]", className)}
        style={
            colour
                ? { backgroundImage: avatarGradient(accentHue(colour)) }
                : undefined
        }
    />
);

const bringing = (candidate: PickCandidate, id: number | "backlog") =>
    candidate.sources.some((s) =>
        id === "backlog"
            ? s.kind === "backlog"
            : s.kind === "list" && s.id === id
    );

const ListSwatch = ({ colour }: { colour: string | null }) => (
    <Swatch
        colour={colour}
        className={colour ? undefined : "bg-content-muted/50"}
    />
);

/**
 * Picks a game to play next, in two steps. First what it picks from: the
 * backlog always, and any of the member's lists they add, all of it or
 * only some platforms. Then a reel of
 * those covers spins and stops on one, weighted towards what they're most
 * hyped for, which they can spin again or put on their Playing shelf.
 */
const PickNextPopup = ({ onClose }: { onClose: () => void }) => {
    const titleId = useId();
    const notify = useNotify();
    const still = usePrefersReducedMotion();
    const { create, patch } = useLogMutations();
    const lists = (useMyLists().data ?? []).filter((l) => l.gameCount > 0);

    const [listIds, setListIds] = useState<number[]>([]);
    const pool = useQuery({
        queryKey: queryKeys.gameLogs.pickPool(true, listIds),
        queryFn: () => fetchPickPool({ backlog: true, lists: listIds }),
        placeholderData: (previous) => previous,
    });
    const { data: systems } = usePlatformSystems();
    const [platforms, setPlatforms] = useState<string[]>([]);
    const candidates = useMemo(
        () => onPlatforms(pool.data ?? [], platforms),
        [pool.data, platforms]
    );
    const platformOptions = useMemo(() => {
        const present = poolPlatforms(pool.data ?? []);
        return systemOptions(
            (systems ?? []).filter((s) => present.includes(s.slug)),
            "All"
        );
    }, [pool.data, systems]);
    const added = listIds.flatMap((id) => lists.filter((l) => l.id === id));

    const [step, setStep] = useState<Step>({ kind: "setup" });
    // What every list would bring on the platforms chosen, asked for only
    // once they're being chosen from.
    const listPool = useListPools(
        lists.map((l) => l.id),
        step.kind === "lists"
    );
    const listCandidates = useMemo(
        () => listPool && onPlatforms(listPool, platforms),
        [listPool, platforms]
    );
    const [picked, setPicked] = useState<PickCandidate | null>(null);
    const heading = useRef<HTMLHeadingElement>(null);
    const reelRegion = useRef<HTMLDivElement>(null);

    // A new step's heading takes focus, so it's read out; the reel's
    // region while it spins, as the button pressed has gone.
    useEffect(() => {
        if (step.kind === "result") heading.current?.focus();
        if (step.kind === "spin") reelRegion.current?.focus();
    }, [step.kind]);

    // The reel standing on the screen before it's spun, from whatever's
    // in the draw.
    const idle = useMemo(
        () =>
            candidates[0]
                ? reelOf(candidates, candidates[0], LEAD, 0).slice(0, LEAD)
                : [],
        [candidates]
    );

    const spin = () => {
        // In the click itself: a phone only lets a page make a sound from
        // inside a tap.
        primeTicks();
        const next = pickGame(candidates, Math.random, picked?.game.id);
        if (!next) return;
        setPicked(next);
        const spinId = Date.now();
        if (still || candidates.length === 1) {
            setStep({
                kind: "result",
                reel: [next],
                landAt: 0,
                spin: spinId,
                mode: "landed",
            });
            return;
        }
        setStep({
            kind: "spin",
            reel: [
                ...idle,
                ...reelOf(
                    candidates,
                    next,
                    REEL_BEFORE - LEAD,
                    REEL_AFTER,
                    Math.random,
                    idle
                ),
            ],
            landAt: REEL_BEFORE,
            spin: spinId,
            mode: "spin",
        });
    };
    const landed = useCallback(
        () =>
            setStep((s) => (s.kind === "spin" ? { ...s, kind: "result" } : s)),
        []
    );

    const toggleList = (id: number) =>
        setListIds((ids) =>
            ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]
        );

    const saving = create.isPending || patch.isPending;
    const startPlaying = () => {
        if (!picked) return;
        const done = {
            onSuccess: () => {
                notify(onPlayingMessage(picked.game.title), "success");
                onClose();
            },
        };
        const startDate = todayIsoDate();
        if (picked.backlogLogId !== null) {
            patch.mutate(
                {
                    logId: picked.backlogLogId,
                    input: { status: "playing", startDate },
                },
                done
            );
        } else {
            create.mutate(
                { gameId: picked.game.id, status: "playing", startDate },
                done
            );
        }
    };

    if (step.kind === "lists") {
        return (
            <Popup
                onClose={onClose}
                titleId={titleId}
                width="w-full sm:max-w-md"
                title="Choose lists"
                blurb={<p>Their games join your backlog in the draw</p>}
                footer={
                    <Button
                        onClick={() => setStep({ kind: "setup" })}
                        className="w-full sm:ml-auto sm:flex sm:w-auto"
                    >
                        Done
                    </Button>
                }
            >
                {/* Room for a few at a glance; past that it scrolls on
                    its own, the button staying put. */}
                <ul className="-mx-1 flex max-h-[45dvh] flex-col gap-1 overflow-y-auto px-1">
                    {lists.map((list) => {
                        const on = listIds.includes(list.id);
                        return (
                            <li key={list.id}>
                                <button
                                    type="button"
                                    role="checkbox"
                                    aria-checked={on}
                                    disabled={
                                        !on && listIds.length >= MAX_LISTS
                                    }
                                    onClick={() => toggleList(list.id)}
                                    className={cn(
                                        "flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 text-left lift disabled:cursor-not-allowed disabled:opacity-50",
                                        "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand",
                                        on
                                            ? "bg-surface-sunken"
                                            : "hover:bg-surface-hover"
                                    )}
                                >
                                    <CoverGrid
                                        covers={list.covers ?? []}
                                        className="w-10 shrink-0"
                                    />
                                    <span className="min-w-0 flex-1">
                                        <span className="flex items-center gap-2 text-body-sm font-medium text-content">
                                            <ListSwatch colour={list.colour} />
                                            <span className="truncate">
                                                {list.name}
                                            </span>
                                        </span>
                                        <GameCount
                                            count={
                                                listCandidates?.filter((c) =>
                                                    bringing(c, list.id)
                                                ).length
                                            }
                                            className="mt-0.5 text-label"
                                        />
                                    </span>
                                    <span
                                        aria-hidden
                                        className={cn(
                                            "grid size-5 shrink-0 place-items-center rounded-xs border",
                                            on
                                                ? "border-action-edge bg-action text-action-ink"
                                                : "border-strong"
                                        )}
                                    >
                                        {on && (
                                            <Check size={13} strokeWidth={3} />
                                        )}
                                    </span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            </Popup>
        );
    }

    const nothing = pool.isSuccess && candidates.length === 0;
    const run = step.kind === "spin" || step.kind === "result" ? step : null;
    const result = step.kind === "result" && picked ? picked : null;
    // How many games each brings to the draw.
    const from = (id: number | "backlog") =>
        candidates.filter((c) => bringing(c, id)).length;
    const covers = (id: number | "backlog") =>
        candidates
            .filter((c) => bringing(c, id))
            .sort((a, b) => (b.hype ?? 0) - (a.hype ?? 0))
            .slice(0, 4)
            .map(({ game }) => ({
                id: game.id,
                title: game.title,
                coverUrl: game.coverUrl,
            }));
    const named = (name: ReactNode, swatch: ReactNode, n: number) => (
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="flex min-w-0 items-center gap-2 text-body font-semibold text-content">
                {swatch}
                <span className="line-clamp-2 leading-snug">{name}</span>
            </span>
            <GameCount
                count={pool.isPending ? undefined : n}
                className="text-body-sm"
            />
        </span>
    );
    // "All" and one platform is nothing to choose.
    const choosesPlatform = platformOptions.length > 2;

    if (result) {
        const { game } = result;
        return (
            <Popup
                onClose={onClose}
                titleId={titleId}
                width="w-full sm:max-w-xl"
                title="Your next game"
                art={game.artworkUrl}
                footer={
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <Button
                            variant="secondary"
                            onClick={spin}
                            disabled={saving}
                            className="w-full sm:ml-auto sm:w-auto"
                        >
                            <Dices size={16} aria-hidden />
                            Spin again
                        </Button>
                        <Button
                            onClick={startPlaying}
                            disabled={saving}
                            className="w-full max-sm:-order-1 sm:w-auto"
                        >
                            <Play size={15} aria-hidden />
                            {saving ? "Adding…" : "Add to Playing"}
                        </Button>
                    </div>
                }
            >
                <div className="flex items-center gap-4 sm:gap-5">
                    <GameCover
                        coverUrl={game.coverUrl}
                        title={game.title}
                        sizes="112px"
                        priority
                        className="aspect-3/4 w-24 shrink-0 animate-settle overflow-hidden rounded-md shadow-cover sm:w-28"
                    />
                    <div className="flex min-w-0 animate-fade-up flex-col gap-1.5">
                        <h3
                            ref={heading}
                            tabIndex={-1}
                            className="line-clamp-2 font-display text-xl leading-tight text-content outline-none sm:text-2xl"
                        >
                            {game.title}
                        </h3>
                        {game.releaseDate && (
                            <p className="font-mono text-label-sm text-content-muted tabular-nums">
                                {releaseYear(game.releaseDate)}
                            </p>
                        )}
                        <p className="text-body-sm text-content-secondary">
                            {sourceLine(result.sources)}
                        </p>
                        {result.hype !== null && (
                            <HypeFlames hype={result.hype} />
                        )}
                    </div>
                </div>
            </Popup>
        );
    }

    return (
        <Popup
            onClose={onClose}
            titleId={titleId}
            width="w-full sm:max-w-2xl"
            title="Pick your next game"
            blurb={
                <p>
                    We’ll spin through your backlog and stop on one, more likely
                    the ones you’re keenest on. Choose lists to put their games
                    in too.
                </p>
            }
        >
            <div
                ref={reelRegion}
                tabIndex={-1}
                aria-label={run ? "Spinning through your games" : undefined}
                role={run ? "status" : undefined}
                className="outline-none"
            >
                {run ? (
                    <PickReel
                        key={run.spin}
                        reel={run.reel}
                        landAt={run.landAt}
                        mode={run.mode}
                        onLanded={landed}
                    />
                ) : (
                    // The whole reel is the way to spin it: no button on
                    // it, just the word, on a shade that keeps it readable
                    // over a pale cover and eases as you point at it. No
                    // blur, scale or tilt: those left it soft and wobbly.
                    <PickReel reel={idle} landAt={0} mode="idle">
                        <button
                            type="button"
                            onClick={spin}
                            disabled={!pool.isSuccess || nothing}
                            className="group absolute inset-0 grid cursor-pointer place-items-center bg-[radial-gradient(ellipse_at_center,rgb(0_0_0/0.55),rgb(0_0_0/0.15)_65%)] transition-opacity duration-300 hover:bg-[radial-gradient(ellipse_at_center,rgb(0_0_0/0.4),rgb(0_0_0/0.05)_65%)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            <span className="inline-flex items-center gap-2.5 font-display text-xl font-semibold tracking-[-0.01em] text-white [text-shadow:0_2px_12px_rgb(0_0_0/0.7)]">
                                <Dices
                                    size={22}
                                    aria-hidden
                                    className="drop-shadow-[0_2px_8px_rgb(0_0_0/0.7)]"
                                />
                                Spin
                            </span>
                        </button>
                    </PickReel>
                )}
            </div>
            <div
                className={cn(
                    "mt-6 transition-opacity",
                    run && "pointer-events-none opacity-50"
                )}
            >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <h3
                        id={`${titleId}-from`}
                        className="font-display text-lg text-content sm:mr-auto"
                    >
                        Picking from
                    </h3>
                    <div className="flex gap-2">
                        {choosesPlatform && (
                            <Dropdown
                                lead="Platform"
                                aria-label="Platform"
                                options={platformOptions}
                                values={platforms}
                                onValuesChange={setPlatforms}
                                className="min-w-0 flex-1 sm:w-52 sm:flex-none"
                                menuClassName="min-w-56"
                            />
                        )}
                        {lists.length > 0 && (
                            <Button
                                variant="secondary"
                                onClick={() => setStep({ kind: "lists" })}
                                className={cn(
                                    "min-h-11 shrink-0",
                                    !choosesPlatform && "max-sm:flex-1"
                                )}
                            >
                                <ListPlus size={16} aria-hidden />
                                Choose lists
                            </Button>
                        )}
                    </div>
                </div>
                <ul
                    aria-labelledby={`${titleId}-from`}
                    className={cn(
                        "mt-3 grid gap-2",
                        added.length > 0 && "sm:grid-cols-2"
                    )}
                >
                    <li className={TILE}>
                        <CoverGrid
                            covers={covers("backlog")}
                            className="w-11"
                        />
                        {named(
                            "Your backlog",
                            <Swatch className="bg-status-backlog" />,
                            from("backlog")
                        )}
                    </li>
                    {added.map((list) => (
                        <li key={list.id} className={TILE}>
                            <CoverGrid
                                covers={covers(list.id)}
                                className="w-11"
                            />
                            {named(
                                list.name,
                                <ListSwatch colour={list.colour} />,
                                from(list.id)
                            )}
                            <button
                                type="button"
                                onClick={() => toggleList(list.id)}
                                aria-label={`Remove ${list.name}`}
                                className="relative grid size-8 shrink-0 cursor-pointer place-items-center rounded-sm text-content-muted transition-colors before:absolute before:-inset-1.5 before:content-[''] hover:bg-surface-hover hover:text-content focus-visible:outline-2 focus-visible:outline-brand"
                            >
                                <X size={16} aria-hidden />
                            </button>
                        </li>
                    ))}
                </ul>
                {/* On platforms chosen, the red noughts say it. */}
                {nothing && platforms.length === 0 && (
                    <p className="mt-2 text-body-sm text-content-secondary">
                        Nothing to pick from yet. Put some games on your backlog
                        {lists.length > 0 ? ", or choose a list" : ""}.
                    </p>
                )}
            </div>
        </Popup>
    );
};

export default PickNextPopup;
