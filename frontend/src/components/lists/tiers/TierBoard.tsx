import {
    useEffect,
    useId,
    useMemo,
    useRef,
    useState,
    type CSSProperties,
    type KeyboardEvent,
} from "react";
import { Link } from "react-router-dom";
import {
    DndContext,
    DragOverlay,
    MouseSensor,
    pointerWithin,
    rectIntersection,
    TouchSensor,
    useDroppable,
    useSensor,
    useSensors,
    type Announcements,
    type CollisionDetection,
    type DragEndEvent,
    type DragOverEvent,
    type UniqueIdentifier,
} from "@dnd-kit/core";
import {
    arrayMove,
    rectSortingStrategy,
    SortableContext,
    useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowLeft, ArrowRight, ExternalLink, Trash2 } from "lucide-react";
import type { GameListDetail, GameListEntry } from "@playrates/shared";
import GameCover from "../../game/GameCover";
import Popup from "../../ui/Popup";
import Button from "../../ui/Button";
import { buttonClass } from "../../ui/buttonClass";
import { cardClass } from "../../ui/cardClass";
import { useNotify } from "../../../contexts/NotificationContext";
import { useSetListTiers } from "../../../hooks/queries/useLists";
import { cn } from "../../../lib/cn";
import {
    findSlot,
    groupByTier,
    moveGame,
    removeFromGroups,
    sameGroups,
    slotName,
    stepGame,
    TIER_SLOTS,
    toPlacements,
    type Step,
    type TierGroups,
    type TierSlot,
} from "./tiers";
import { COVER_WIDTH, TIER_STYLE } from "./tierStyles";

const SLOT_ID = "slot:";

// A cover that changes row is drawn anew, so focus follows it there.
const refocus = (id: number) =>
    requestAnimationFrame(() =>
        document
            .querySelector<HTMLElement>(`[data-tier-cover="${id}"]`)
            ?.focus()
    );

const STEPS: Record<string, Step | undefined> = {
    ArrowUp: "up",
    ArrowDown: "down",
    ArrowLeft: "left",
    ArrowRight: "right",
};
const slotFromId = (id: UniqueIdentifier): TierSlot | undefined =>
    String(id).startsWith(SLOT_ID)
        ? (String(id).slice(SLOT_ID.length) as TierSlot)
        : undefined;

/* Where the pointer is, not whose corners are nearest: by corners a cover
   in the row above or below won, so most rows never took a drop. Over a
   cover, that cover; over the rest of a row, the row; outside every row,
   whatever the dragged cover overlaps. */
const underPointer: CollisionDetection = (args) => {
    const within = pointerWithin(args);
    if (within.length > 0) {
        const covers = within.filter((c) => !slotFromId(c.id));
        return covers.length > 0 ? covers : within;
    }
    return rectIntersection(args);
};

interface TierBoardProps {
    list: GameListDetail;
    isOwner: boolean;
    onRemove: (gameId: number) => void;
}

/**
 * A tier list: rows S to F, and a tray of games not in a tier yet. Its
 * owner drags a cover between rows, by mouse, a held finger or the
 * keyboard (Space to lift, arrows, Space to drop), or picks a tier from a
 * cover's sheet. Everyone else sees the board, each cover a link.
 */
const TierBoard = ({ list, isOwner, onRemove }: TierBoardProps) => {
    const notify = useNotify();
    const save = useSetListTiers(list.id);
    const hintId = useId();
    const byId = useMemo(
        () => new Map(list.games.map((e) => [e.game.id, e])),
        [list.games]
    );

    /* What a move asked for, held until the list catches up, so a drop
       doesn't jump back for a frame before the save's own update lands. */
    const [held, setHeld] = useState<{
        from: GameListEntry[];
        groups: TierGroups;
    } | null>(null);
    const saved = useMemo(() => groupByTier(list.games), [list.games]);
    const settled = held?.from === list.games ? held.groups : saved;

    // Mid-drag, where everything is now; settled again on drop.
    const [dragging, setDragging] = useState<{
        id: number;
        groups: TierGroups;
    } | null>(null);
    const groups = dragging?.groups ?? settled;
    const [sheetFor, setSheetFor] = useState<number | null>(null);
    const [said, setSaid] = useState("");

    const titleOf = (id: UniqueIdentifier) =>
        byId.get(Number(id))?.game.title ?? "Game";
    const placeIn = (g: TierGroups, id: number) => {
        const slot = findSlot(g, id);
        return slot
            ? `${slotName(slot)}, ${g[slot].indexOf(id) + 1} of ${g[slot].length}`
            : "";
    };

    const commit = (next: TierGroups, announce?: string) => {
        if (sameGroups(next, settled)) return;
        setHeld({ from: list.games, groups: next });
        if (announce) setSaid(announce);
        save.mutate(toPlacements(next), {
            onError: () => {
                setHeld(null);
                notify("Couldn’t save that move. Try again.", "error");
            },
        });
    };

    const sensors = useSensors(
        // A few pixels before a mouse drag starts, so a click still opens
        // the sheet; a finger holds first, so the page still scrolls.
        useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
        useSensor(TouchSensor, {
            activationConstraint: { delay: 220, tolerance: 8 },
        })
    );

    /* The keyboard moves by rows and places rather than by where things
       sit on screen, which skipped an empty tier: Space lifts, the arrows
       step, Space or Enter drops, Escape puts it back. */
    const [keyed, setKeyed] = useState<number | null>(null);
    useEffect(() => {
        if (keyed !== null) refocus(keyed);
    }, [keyed, groups]);

    // Space's click comes on key up, after the lift or drop it made.
    const keyedAt = useRef(0);
    const openSheet = (id: number) => {
        if (Date.now() - keyedAt.current > 400) setSheetFor(id);
    };

    const onCoverKey = (id: number, event: KeyboardEvent<HTMLElement>) => {
        if (event.key === " " || (keyed === id && event.key === "Enter")) {
            keyedAt.current = Date.now();
        }
        const lifted = dragging?.id === id && keyed === id;
        const step = STEPS[event.key];
        if (!lifted) {
            if (event.key !== " ") return;
            event.preventDefault();
            setKeyed(id);
            setDragging({ id, groups: settled });
            setSaid(
                `Picked up ${titleOf(id)}, in ${placeIn(settled, id)}. The arrow keys move it, Space drops it, Escape puts it back.`
            );
            return;
        }
        if (step) {
            event.preventDefault();
            const next = stepGame(dragging.groups, id, step);
            if (next === dragging.groups) return;
            setDragging({ id, groups: next });
            setSaid(`${placeIn(next, id)}.`);
        } else if (event.key === " " || event.key === "Enter") {
            event.preventDefault();
            const next = dragging.groups;
            setDragging(null);
            commit(next, `${titleOf(id)} dropped in ${placeIn(next, id)}.`);
            setKeyed(null);
            refocus(id);
        } else if (event.key === "Escape") {
            event.preventDefault();
            setDragging(null);
            setKeyed(null);
            setSaid(`${titleOf(id)} put back in ${placeIn(settled, id)}.`);
            refocus(id);
        } else if (event.key === "Tab") {
            setDragging(null);
            setKeyed(null);
        }
    };

    const slotOfOver = (g: TierGroups, id: UniqueIdentifier) =>
        slotFromId(id) ?? findSlot(g, Number(id));

    const onDragOver = ({ active, over }: DragOverEvent) => {
        if (!over || !dragging) return;
        const id = Number(active.id);
        const from = findSlot(dragging.groups, id);
        const to = slotOfOver(dragging.groups, over.id);
        if (!from || !to || from === to) return;
        const at = slotFromId(over.id)
            ? undefined
            : dragging.groups[to].indexOf(Number(over.id));
        setDragging({ id, groups: moveGame(dragging.groups, id, to, at) });
    };

    const onDragEnd = ({ active, over }: DragEndEvent) => {
        if (!dragging) return;
        let next = dragging.groups;
        const id = Number(active.id);
        const slot = findSlot(next, id);
        if (over && slot && !slotFromId(over.id)) {
            const items = next[slot];
            const to = items.indexOf(Number(over.id));
            if (to >= 0)
                next = {
                    ...next,
                    [slot]: arrayMove(items, items.indexOf(id), to),
                };
        }
        setDragging(null);
        commit(next);
    };

    const announcements: Announcements = {
        onDragStart: ({ active }) =>
            `Picked up ${titleOf(active.id)}, in ${placeIn(settled, Number(active.id))}.`,
        onDragOver: ({ active }) =>
            dragging
                ? `${titleOf(active.id)} is in ${placeIn(dragging.groups, Number(active.id))}.`
                : undefined,
        onDragEnd: ({ active }) =>
            `${titleOf(active.id)} dropped in ${placeIn(dragging?.groups ?? settled, Number(active.id))}.`,
        onDragCancel: ({ active }) =>
            `${titleOf(active.id)} put back in ${placeIn(settled, Number(active.id))}.`,
    };

    const sheetEntry = sheetFor === null ? undefined : byId.get(sheetFor);
    const active = dragging ? byId.get(dragging.id) : undefined;
    const showTray = groups.unplaced.length > 0 || (isOwner && !!dragging);

    const rows = (
        <>
            <div
                className={cardClass("divide-y divide-subtle overflow-hidden", {
                    padding: "none",
                })}
            >
                {TIER_SLOTS.filter((slot) => slot !== "unplaced").map(
                    (slot) => (
                        <TierRow
                            key={slot}
                            slot={slot}
                            ids={groups[slot]}
                            byId={byId}
                            isOwner={isOwner}
                            draggingId={
                                keyed === null ? dragging?.id : undefined
                            }
                            liftedId={keyed}
                            onOpen={openSheet}
                            onKey={onCoverKey}
                        />
                    )
                )}
            </div>
            {showTray && (
                <TierRow
                    slot="unplaced"
                    ids={groups.unplaced}
                    byId={byId}
                    isOwner={isOwner}
                    draggingId={keyed === null ? dragging?.id : undefined}
                    liftedId={keyed}
                    onOpen={openSheet}
                    onKey={onCoverKey}
                />
            )}
        </>
    );

    return (
        <section
            aria-label={`${list.name}, by tier`}
            className="flex flex-col gap-3"
        >
            {isOwner && (
                <p id={hintId} className="text-label text-content-muted">
                    Drag a cover into a tier, or select it to choose one.
                </p>
            )}

            {isOwner ? (
                <DndContext
                    sensors={sensors}
                    collisionDetection={underPointer}
                    accessibility={{
                        announcements,
                        screenReaderInstructions: {
                            draggable:
                                "Enter chooses a tier for it. Space picks it up to move with the arrow keys.",
                        },
                    }}
                    onDragStart={({ active }) =>
                        setDragging({ id: Number(active.id), groups: settled })
                    }
                    onDragOver={onDragOver}
                    onDragEnd={onDragEnd}
                    onDragCancel={() => setDragging(null)}
                >
                    {rows}
                    <DragOverlay>
                        {active && (
                            <div
                                className={cn(
                                    COVER_WIDTH,
                                    "cursor-grabbing rounded-xs shadow-cover-hover"
                                )}
                            >
                                <GameCover
                                    coverUrl={active.game.coverUrl}
                                    title={active.game.title}
                                    sizes="80px"
                                    className="aspect-3/4 w-full rounded-xs"
                                />
                            </div>
                        )}
                    </DragOverlay>
                </DndContext>
            ) : (
                rows
            )}

            <p aria-live="polite" className="sr-only">
                {said}
            </p>

            {sheetEntry && (
                <TierSheet
                    entry={sheetEntry}
                    groups={settled}
                    listName={list.name}
                    onMove={(to, index) => {
                        const id = sheetEntry.game.id;
                        const next = moveGame(settled, id, to, index);
                        commit(
                            next,
                            `${sheetEntry.game.title} moved to ${placeIn(next, id)}.`
                        );
                    }}
                    onRemove={() => {
                        const id = sheetEntry.game.id;
                        setHeld({
                            from: list.games,
                            groups: removeFromGroups(settled, id),
                        });
                        onRemove(id);
                        setSheetFor(null);
                    }}
                    onClose={() => setSheetFor(null)}
                />
            )}
        </section>
    );
};

interface TierRowProps {
    slot: TierSlot;
    ids: number[];
    byId: Map<number, GameListEntry>;
    isOwner: boolean;
    draggingId?: number;
    liftedId?: number | null;
    onOpen: (gameId: number) => void;
    onKey?: (gameId: number, event: KeyboardEvent<HTMLElement>) => void;
}

/** One tier: its plate, then its covers. The tray is a row of its own
 *  under the board, without a plate. */
const TierRow = ({
    slot,
    ids,
    byId,
    isOwner,
    draggingId,
    liftedId,
    onOpen,
    onKey,
}: TierRowProps) => {
    const headingId = useId();
    const { setNodeRef, isOver } = useDroppable({
        id: `${SLOT_ID}${slot}`,
        disabled: !isOwner,
    });
    const tray = slot === "unplaced";
    const style = tray ? undefined : TIER_STYLE[slot];

    const covers = (
        <ul
            aria-labelledby={headingId}
            className="flex min-h-[calc(3.5rem*4/3+1rem)] flex-1 flex-wrap content-start gap-1.5 p-2 sm:min-h-[calc(4.5rem*4/3+1.25rem)] sm:gap-2 sm:p-2.5 lg:min-h-[calc(5rem*4/3+1.25rem)]"
        >
            {ids.map((id) => {
                const entry = byId.get(id);
                if (!entry) return null;
                return isOwner ? (
                    <SortableCover
                        key={id}
                        entry={entry}
                        ghost={draggingId === id}
                        lifted={liftedId === id}
                        onOpen={() => onOpen(id)}
                        onKey={(event) => onKey?.(id, event)}
                    />
                ) : (
                    <li key={id} className={COVER_WIDTH}>
                        <Link
                            to={`/game/${id}`}
                            title={entry.game.title}
                            className="group/cover block rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                        >
                            <GameCover
                                coverUrl={entry.game.coverUrl}
                                title={entry.game.title}
                                sizes="80px"
                                className="aspect-3/4 w-full rounded-xs shadow-cover transition-[translate,box-shadow] duration-200 group-hover/cover:-translate-y-0.5 group-hover/cover:shadow-cover-hover"
                            />
                        </Link>
                    </li>
                );
            })}
        </ul>
    );

    const sortable = (
        <SortableContext items={ids} strategy={rectSortingStrategy}>
            {covers}
        </SortableContext>
    );

    // The whole row takes a drop, its letter too, not only the strip of
    // covers beside it.
    const dropRef = isOwner ? setNodeRef : undefined;

    if (tray) {
        return (
            <div
                ref={dropRef}
                className={cn(
                    "rounded-lg border border-dashed border-strong bg-surface-sunken/40 transition-colors",
                    isOver && "border-brand bg-surface-hover"
                )}
            >
                <h3
                    id={headingId}
                    className="px-3 pt-2.5 text-label font-medium text-content-secondary sm:px-3.5"
                >
                    Unplaced
                </h3>
                {isOwner ? sortable : covers}
            </div>
        );
    }

    return (
        <div
            ref={dropRef}
            className={cn(
                "flex transition-colors",
                isOver ? "bg-surface-hover" : style!.row
            )}
        >
            <h3
                id={headingId}
                className={cn(
                    "grid w-12 shrink-0 place-items-center text-tier-ink sm:w-16",
                    style!.plate
                )}
            >
                <span
                    aria-hidden
                    className="font-display text-[22px] leading-none font-semibold sm:text-[28px]"
                >
                    {slot.toUpperCase()}
                </span>
                <span className="sr-only">{slotName(slot)}</span>
            </h3>
            {isOwner ? sortable : covers}
        </div>
    );
};

/** A cover its owner can drag, or select for the sheet. */
const SortableCover = ({
    entry,
    ghost,
    lifted,
    onOpen,
    onKey,
}: {
    entry: GameListEntry;
    ghost: boolean;
    lifted: boolean;
    onOpen: () => void;
    onKey: (event: KeyboardEvent<HTMLElement>) => void;
}) => {
    const { setNodeRef, attributes, listeners, transform, transition } =
        useSortable({ id: entry.game.id });
    const style: CSSProperties = {
        transform: CSS.Translate.toString(transform),
        transition,
    };
    return (
        <li ref={setNodeRef} style={style} className={COVER_WIDTH}>
            <button
                type="button"
                {...attributes}
                {...listeners}
                // dnd-kit names it "draggable"; it's a game first.
                aria-roledescription="game you can move"
                aria-label={entry.game.title}
                title={entry.game.title}
                data-tier-cover={entry.game.id}
                onKeyDown={onKey}
                onClick={() => {
                    if (!lifted) onOpen();
                }}
                className={cn(
                    "group/cover block w-full cursor-grab touch-manipulation rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand active:cursor-grabbing",
                    ghost && "opacity-30",
                    lifted &&
                        "relative z-10 -translate-y-1 rounded-xs ring-2 ring-brand ring-offset-2 ring-offset-surface-raised"
                )}
            >
                <GameCover
                    coverUrl={entry.game.coverUrl}
                    title={entry.game.title}
                    sizes="80px"
                    className="pointer-events-none aspect-3/4 w-full rounded-xs shadow-cover transition-[translate,box-shadow] duration-200 select-none group-hover/cover:-translate-y-0.5 group-hover/cover:shadow-cover-hover"
                />
            </button>
        </li>
    );
};

interface TierSheetProps {
    entry: GameListEntry;
    groups: TierGroups;
    listName: string;
    /** To a tier, at an index there; the end when none is given. */
    onMove: (to: TierSlot, index?: number) => void;
    onRemove: () => void;
    onClose: () => void;
}

/** A cover's sheet: the tiers to put it in, a step along its own, and
 *  the way to its page or out of the list. */
const TierSheet = ({
    entry,
    groups,
    listName,
    onMove,
    onRemove,
    onClose,
}: TierSheetProps) => {
    const titleId = useId();
    const id = entry.game.id;
    const slot = findSlot(groups, id) ?? "unplaced";
    const at = groups[slot].indexOf(id);
    const count = groups[slot].length;

    return (
        <Popup
            onClose={onClose}
            titleId={titleId}
            width="sm:w-md"
            title={entry.game.title}
            cover={entry.game.coverUrl}
            art={entry.game.artworkUrl}
            blurb={`${slotName(slot)} in ${listName}`}
        >
            <fieldset className="flex flex-col gap-2.5">
                <legend className="mb-2.5 text-label font-medium text-content">
                    Move to
                </legend>
                <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
                    {TIER_SLOTS.filter((s) => s !== "unplaced").map((s) => {
                        const here = s === slot;
                        return (
                            <button
                                key={s}
                                type="button"
                                aria-pressed={here}
                                aria-label={slotName(s)}
                                onClick={() => {
                                    if (!here) onMove(s);
                                    onClose();
                                }}
                                className={cn(
                                    "grid aspect-square min-h-11 place-items-center rounded-sm font-display text-[22px] font-semibold text-tier-ink transition-transform hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                                    TIER_STYLE[s].pick,
                                    here &&
                                        "ring-2 ring-content ring-offset-2 ring-offset-surface-raised"
                                )}
                            >
                                <span aria-hidden>{s.toUpperCase()}</span>
                            </button>
                        );
                    })}
                </div>
                <Button
                    variant="secondary"
                    aria-pressed={slot === "unplaced"}
                    disabled={slot === "unplaced"}
                    onClick={() => {
                        onMove("unplaced");
                        onClose();
                    }}
                    className="w-full max-sm:min-h-11"
                >
                    {slot === "unplaced" ? "Unplaced" : "Back to Unplaced"}
                </Button>
            </fieldset>

            {count > 1 && (
                <div className="mt-4 flex items-center gap-2 border-t border-subtle pt-4">
                    <span className="mr-auto text-body-sm text-content-secondary">
                        {at + 1} of {count} in {slotName(slot)}
                    </span>
                    <Button
                        variant="secondary"
                        size="icon"
                        aria-label="Earlier in the tier"
                        title="Earlier in the tier"
                        disabled={at === 0}
                        onClick={() => onMove(slot, at - 1)}
                    >
                        <ArrowLeft size={18} aria-hidden />
                    </Button>
                    <Button
                        variant="secondary"
                        size="icon"
                        aria-label="Later in the tier"
                        title="Later in the tier"
                        disabled={at === count - 1}
                        onClick={() => onMove(slot, at + 1)}
                    >
                        <ArrowRight size={18} aria-hidden />
                    </Button>
                </div>
            )}

            <div className="mt-4 flex flex-col gap-2 border-t border-subtle pt-4 sm:flex-row">
                <Link
                    to={`/game/${id}`}
                    className={buttonClass(
                        "secondary",
                        "max-sm:min-h-11 sm:flex-1"
                    )}
                >
                    <ExternalLink size={15} aria-hidden />
                    Game page
                </Link>
                <Button
                    variant="ghost"
                    onClick={onRemove}
                    className="max-sm:min-h-11 sm:flex-1"
                >
                    <Trash2 size={15} aria-hidden />
                    Remove from list
                </Button>
            </div>
        </Popup>
    );
};

export default TierBoard;
