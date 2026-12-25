import type { ReactNode } from "react";
import {
    useCallback,
    useEffect,
    useId,
    useMemo,
    useRef,
    useState,
} from "react";
import { Check, Dices, ListPlus, Play } from "lucide-react";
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
import { backlogPlatforms, onPlatforms } from "../../lib/pickNext/onPlatforms";
import { systemOptions } from "../../lib/platformIcons";
import { pickGame, reelOf } from "../../lib/pickNext/pick";
import { accentHue, avatarGradient } from "../../lib/profileAccent";
import CoverGrid from "../game/CoverGrid";
import GameCover from "../game/GameCover";
import HypeFlames from "../gamelog/HypeFlames";
import Button from "../ui/Button";
import Dropdown from "../ui/Dropdown";
import Popup from "../ui/Popup";
import { Skeleton } from "../ui/Skeleton";
import PickReel from "./PickReel";
import { gameCount, onPlayingMessage, sourceLine } from "./pickCopy";
import { primeTicks } from "../../lib/pickNext/reelSound";

/** Covers before the pick and after it: enough for five seconds of
 *  spinning, and a few past the marker as it stops. */
const REEL_BEFORE = 44;
const REEL_AFTER = 6;

/** The most lists one pick reads, as the API takes. */
const MAX_LISTS = 12;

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

/** A row of what's in the draw: its covers, its name, a way to take it
 *  out, and how many games it has. */
const ROW =
    "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 py-2 sm:grid-cols-[auto_minmax(0,1fr)_auto_auto]";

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

const ListSwatch = ({ colour }: { colour: string | null }) => (
    <Swatch
        colour={colour}
        className={colour ? undefined : "bg-content-muted/50"}
    />
);

/**
 * Picks a game to play next, in two steps. First what it picks from: the
 * backlog always, all of it or only some platforms, and any of the
 * member's lists they add. Then a reel of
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
        const present = backlogPlatforms(pool.data ?? []);
        return systemOptions(
            (systems ?? []).filter((s) => present.includes(s.slug)),
            "All"
        );
    }, [pool.data, systems]);
    const added = listIds.flatMap((id) => lists.filter((l) => l.id === id));

    const [step, setStep] = useState<Step>({ kind: "setup" });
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
                                        <span className="mt-0.5 block text-label-sm text-content-muted">
                                            {gameCount(list.gameCount)}
                                        </span>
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
        candidates.filter((c) =>
            c.sources.some((s) =>
                id === "backlog"
                    ? s.kind === "backlog"
                    : s.kind === "list" && s.id === id
            )
        ).length;
    const backlogCovers = candidates
        .filter((c) => c.sources.some((s) => s.kind === "backlog"))
        .sort((a, b) => (b.hype ?? 0) - (a.hype ?? 0))
        .slice(0, 4)
        .map(({ game }) => ({
            id: game.id,
            title: game.title,
            coverUrl: game.coverUrl,
        }));
    const count = (n: number) =>
        pool.isPending ? (
            <Skeleton className="h-4 w-14" />
        ) : (
            <span className="text-body-sm text-content-secondary tabular-nums">
                {gameCount(n)}
            </span>
        );
    // Under the name on a phone, so the name keeps the row's width; its
    // own column from sm.
    const named = (name: ReactNode, swatch: ReactNode, n: number) => (
        <span className="flex min-w-0 flex-col gap-0.5">
            <span className="flex min-w-0 items-center gap-2 text-body-sm font-medium text-content">
                {swatch}
                <span className="truncate">{name}</span>
            </span>
            <span className="pl-4.5 text-label-sm sm:hidden">{count(n)}</span>
        </span>
    );
    const wideCount = (n: number) => (
        <span className="max-sm:hidden">{count(n)}</span>
    );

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
            width="w-full sm:max-w-xl"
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
                    "mt-4 transition-opacity",
                    run && "pointer-events-none opacity-50"
                )}
            >
                <div className="flex items-center justify-between gap-4">
                    <h3
                        id={`${titleId}-from`}
                        className="text-label-sm text-content-muted"
                    >
                        Picking from
                    </h3>
                    {lists.length > 0 && (
                        <button
                            type="button"
                            onClick={() => setStep({ kind: "lists" })}
                            className="relative inline-flex cursor-pointer items-center gap-1.5 text-label-sm text-content-secondary before:absolute before:-inset-x-1 before:-inset-y-3 before:content-[''] hover:text-content focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                        >
                            <ListPlus size={14} aria-hidden />
                            Choose lists
                        </button>
                    )}
                </div>
                <ul
                    aria-labelledby={`${titleId}-from`}
                    className="-mx-1 mt-1 max-h-[26dvh] overflow-y-auto px-1"
                >
                    <li className={ROW}>
                        <CoverGrid covers={backlogCovers} className="w-10" />
                        {named(
                            "Your backlog",
                            <Swatch className="bg-status-backlog" />,
                            from("backlog")
                        )}
                        <span />
                        {wideCount(from("backlog"))}
                        {/* "All" and one platform is nothing to choose. */}
                        {platformOptions.length > 2 && (
                            <div className="col-span-full mt-2">
                                <Dropdown
                                    lead="Platform"
                                    aria-label="Platform for your backlog"
                                    options={platformOptions}
                                    values={platforms}
                                    onValuesChange={setPlatforms}
                                />
                            </div>
                        )}
                    </li>
                    {added.map((list) => (
                        <li key={list.id} className={ROW}>
                            <CoverGrid
                                covers={list.covers ?? []}
                                className="w-10"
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
                                className="relative shrink-0 cursor-pointer rounded-xs px-2 py-1 text-label-sm text-content-muted before:absolute before:inset-x-0 before:-inset-y-2 before:content-[''] hover:bg-surface-hover hover:text-content focus-visible:outline-2 focus-visible:outline-brand"
                            >
                                Remove
                            </button>
                            {wideCount(from(list.id))}
                        </li>
                    ))}
                </ul>
                {nothing && (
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
