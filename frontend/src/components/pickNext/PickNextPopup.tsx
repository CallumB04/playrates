import {
    useEffect,
    useId,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from "react";
import { Check, ListPlus, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import type { PickCandidate } from "@playrates/shared";
import { fetchPickPool } from "../../api";
import { queryKeys } from "../../api/queryKeys";
import { useNotify } from "../../contexts/NotificationContext";
import { useLogMutations } from "../../hooks/queries/useGameLogs";
import { usePlatformSystems } from "../../hooks/queries/useGames";
import { useMyLists } from "../../hooks/queries/useLists";
import { cn } from "../../lib/cn";
import { todayIsoDate } from "../../lib/format";
import { onPlatforms, poolPlatforms } from "../../lib/pickNext/onPlatforms";
import { systemOptions } from "../../lib/platformIcons";
import { accentHue, avatarGradient } from "../../lib/profileAccent";
import CoverGrid from "../game/CoverGrid";
import BrandPattern from "../ui/BrandPattern";
import Button from "../ui/Button";
import { buttonClass } from "../ui/buttonClass";
import Dropdown from "../ui/Dropdown";
import Modal from "../ui/Modal";
import GameCount from "./GameCount";
import { MAX_LISTS } from "./maxLists";
import { onPlayingMessage } from "./pickCopy";
import SpinStage from "./SpinStage";
import { useListPools } from "./useListPools";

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

/** One of what's in the draw: its name, how many games it brings and, for
 *  a list, a way to take it out. */
const Bringing = ({
    name,
    swatch,
    count,
    onRemove,
}: {
    name: string;
    swatch: ReactNode;
    count: number | undefined;
    onRemove?: () => void;
}) => (
    <li className="flex min-h-11 max-w-full min-w-0 items-center gap-2 text-body-sm">
        {swatch}
        <span className="truncate font-semibold text-content sm:max-w-56">
            {name}
        </span>
        <GameCount count={count} className="shrink-0" />
        {onRemove && (
            <button
                type="button"
                onClick={onRemove}
                aria-label={`Remove ${name}`}
                className="group/x -mx-3 grid size-11 shrink-0 cursor-pointer place-items-center rounded-sm text-content-secondary focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-brand"
            >
                {/* A thumb's 44px, each its own and none over another: the
                    square seen is smaller. */}
                <span className="grid size-7 place-items-center rounded-sm transition-colors group-hover/x:bg-surface-hover group-hover/x:text-content group-active/x:bg-surface-active">
                    <X size={16} aria-hidden />
                </span>
            </button>
        )}
    </li>
);

/**
 * The random picker over the page they were on: the backlog always, any
 * of their lists they add, all of it or only some platforms, spun by
 * SpinStage. A large popup from sm; a phone's whole screen, as the covers
 * need the room.
 */
const PickNextPopup = ({ onClose }: { onClose: () => void }) => {
    const titleId = useId();
    const notify = useNotify();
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

    const [choosing, setChoosing] = useState(false);
    // What every list would bring on the platforms chosen, asked for only
    // once they're being chosen from.
    const listPool = useListPools(
        lists.map((l) => l.id),
        choosing
    );
    const listCandidates = useMemo(
        () => listPool && onPlatforms(listPool, platforms),
        [listPool, platforms]
    );

    // Choosing lists and back: each step's heading takes the focus its
    // button had.
    const heading = useRef<HTMLHeadingElement>(null);
    const chooser = useRef<HTMLButtonElement>(null);
    const chose = useRef(false);
    useEffect(() => {
        if (choosing) heading.current?.focus();
        else if (chose.current) chooser.current?.focus();
        chose.current = choosing;
    }, [choosing]);

    const toggleList = (id: number) =>
        setListIds((ids) =>
            ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]
        );

    const startPlaying = (picked: PickCandidate) => {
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

    const nothing = pool.isSuccess && candidates.length === 0;
    // How many games each brings to the draw.
    const from = (id: number | "backlog") =>
        pool.isPending
            ? undefined
            : candidates.filter((c) => bringing(c, id)).length;
    // "All" and one platform is nothing to choose.
    const choosesPlatform = platformOptions.length > 2;

    const draw = (
        <div className="mx-auto flex max-w-4xl flex-col items-center gap-2.5">
            {(choosesPlatform || lists.length > 0) && (
                <div className="flex w-full gap-2 sm:w-auto">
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
                        <button
                            ref={chooser}
                            type="button"
                            onClick={() => setChoosing(true)}
                            className={buttonClass(
                                "secondary",
                                cn(
                                    "shrink-0",
                                    !choosesPlatform && "max-sm:flex-1"
                                )
                            )}
                        >
                            <ListPlus size={16} aria-hidden />
                            Choose lists
                        </button>
                    )}
                </div>
            )}
            <ul
                aria-label="Picking from"
                className="flex max-w-full flex-wrap justify-center gap-x-4"
            >
                <Bringing
                    name="Your backlog"
                    swatch={<Swatch className="bg-status-backlog" />}
                    count={from("backlog")}
                />
                {added.map((list) => (
                    <Bringing
                        key={list.id}
                        name={list.name}
                        swatch={<ListSwatch colour={list.colour} />}
                        count={from(list.id)}
                        onRemove={() => toggleList(list.id)}
                    />
                ))}
            </ul>
            {/* On platforms chosen, the red noughts say it. */}
            {nothing && platforms.length === 0 && (
                <p className="text-center text-body-sm text-balance text-content-secondary">
                    Nothing to pick from yet. Put some games on your backlog
                    {lists.length > 0 ? ", or choose a list" : ""}.
                </p>
            )}
        </div>
    );

    return (
        <Modal
            onClose={onClose}
            labelledBy={titleId}
            showCloseButton={false}
            // The whole screen on a phone: a close button, not a sheet to
            // pull down.
            grabbable={false}
            // Dark in both themes: a screen the covers are shown on.
            className="dark overflow-hidden! border-0! bg-surface! p-0! text-content max-sm:h-dvh max-sm:max-h-none! max-sm:rounded-none! sm:h-[min(46rem,90dvh)] sm:w-full sm:max-w-5xl sm:rounded-xl!"
        >
            <div className="relative isolate flex h-full flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
                <BrandPattern
                    lit="none"
                    cell={150}
                    className="-z-20 opacity-45 brand-ground-faint"
                />
                <div className="flex h-14 shrink-0 items-center justify-end px-3">
                    <button
                        type="button"
                        aria-label="Close"
                        onClick={onClose}
                        className="grid size-11 cursor-pointer place-items-center rounded-full text-content transition-colors hover:bg-overlay-chip-light"
                    >
                        <X size={22} aria-hidden />
                    </button>
                </div>
                {choosing ? (
                    <div className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col gap-4 px-4 pb-5 sm:pb-8">
                        <h2
                            ref={heading}
                            id={titleId}
                            tabIndex={-1}
                            className="shrink-0 font-display text-section text-content outline-none"
                        >
                            Choose lists
                        </h2>
                        <div className="-mx-2.5 min-h-0 flex-1 overflow-y-auto">
                            <ul className="flex flex-col gap-1">
                                {lists.map((list) => {
                                    const on = listIds.includes(list.id);
                                    return (
                                        <li key={list.id}>
                                            <button
                                                type="button"
                                                role="checkbox"
                                                aria-checked={on}
                                                disabled={
                                                    !on &&
                                                    listIds.length >= MAX_LISTS
                                                }
                                                onClick={() =>
                                                    toggleList(list.id)
                                                }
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
                                                        <ListSwatch
                                                            colour={list.colour}
                                                        />
                                                        <span className="truncate">
                                                            {list.name}
                                                        </span>
                                                    </span>
                                                    <GameCount
                                                        count={
                                                            listCandidates?.filter(
                                                                (c) =>
                                                                    bringing(
                                                                        c,
                                                                        list.id
                                                                    )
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
                                                        <Check
                                                            size={13}
                                                            strokeWidth={3}
                                                        />
                                                    )}
                                                </span>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                        <Button
                            size="lg"
                            onClick={() => setChoosing(false)}
                            className="w-full shrink-0"
                        >
                            Done
                        </Button>
                    </div>
                ) : (
                    <SpinStage
                        size="popup"
                        headingId={titleId}
                        heading="Let us pick your next game"
                        candidates={candidates}
                        onPlay={startPlaying}
                        saving={create.isPending || patch.isPending}
                        extra={draw}
                    />
                )}
            </div>
        </Modal>
    );
};

export default PickNextPopup;
