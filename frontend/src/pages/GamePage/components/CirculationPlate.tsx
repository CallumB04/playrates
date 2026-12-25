import { useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cardClass } from "../../../components/ui/cardClass";
import { figureClass } from "../../../components/ui/figureClass";
import { popoverClass } from "../../../components/ui/popover";
import {
    GAME_STATUSES,
    PLAYED_STATUSES,
    STATUS_PRESENTATION,
    type DisplayStatus,
} from "../../../constants/gameStatus";
import { formatCount, formatPercent, plural } from "../../../lib/format";
import { cn } from "../../../lib/cn";

interface CirculationPlateProps {
    byStatus: Record<string, number>;
    /** A slice of byStatus.played; the rest carry no substatus. */
    byPlayedStatus: Record<string, number>;
    logCount: number;
}

interface Ending {
    key: string;
    /** Whose mark and hue it wears. Plain played has none of its own. */
    status: DisplayStatus;
    label: string;
    count: number;
}

/* Written out whole so Tailwind finds them. */
const FILL: Record<(typeof GAME_STATUSES)[number], string> = {
    played: "bg-status-played",
    playing: "bg-status-playing",
    backlog: "bg-status-backlog",
    wishlist: "bg-status-wishlist",
};

/** A shelf: its name, how many hold the game there, and their share. */
const Shelf = ({
    status,
    count,
    share,
    opens = false,
}: {
    status: DisplayStatus;
    count: number;
    share: number;
    /** There's more to see by pressing it. */
    opens?: boolean;
}) => {
    const { label, icon: Mark, markTone } = STATUS_PRESENTATION[status];
    return (
        <span
            className={cn(
                "flex flex-col gap-1.5 text-left",
                count === 0 && "opacity-60"
            )}
        >
            <span className="flex items-center gap-1.5 text-body-sm text-content-secondary">
                <Mark
                    size={15}
                    aria-hidden
                    className={cn("shrink-0", markTone)}
                />
                {label}
                {opens && (
                    <ChevronDown
                        size={13}
                        aria-hidden
                        className="text-content-muted"
                    />
                )}
            </span>
            <span className="flex items-baseline gap-2">
                <span className={figureClass("lg", "leading-none")}>
                    {formatCount(count)}
                </span>
                <span className="font-mono text-label-sm text-content-muted tabular-nums">
                    {formatPercent(share)}
                </span>
            </span>
        </span>
    );
};

/** How the shelves hold this game: one bar split between them, and a figure
 *  for each, whose part of the bar lights as you point at it. Played shows how those
 *  plays ended over it: on hover, or a tap where there's no hover. */
const CirculationPlate = ({
    byStatus,
    byPlayedStatus,
    logCount,
}: CirculationPlateProps) => {
    const [open, setOpen] = useState(false);
    const [lit, setLit] = useState<string | null>(null);
    /* A tap fires the mouse's enter as well as the click, which shut what
       it had just opened: a mouse opens it by hovering, anything else by
       pressing. */
    const pointer = useRef<string>("mouse");
    // Focus from a press is the press's to handle; only the keyboard's opens.
    const pressing = useRef(false);
    const shareOf = (count: number) => (logCount === 0 ? 0 : count / logCount);
    const played = byStatus.played ?? 0;

    /* Plain played first, as the log editor lists it, then the endings. The
       plain count is what is left once the endings are taken off. An ending
       nobody chose still shows, at nought. */
    const endings: Ending[] = [
        {
            key: "played",
            status: "played" as DisplayStatus,
            label: "Just played",
            count: Math.max(
                0,
                PLAYED_STATUSES.reduce(
                    (left, s) => left - (byPlayedStatus[s] ?? 0),
                    played
                )
            ),
        },
        ...PLAYED_STATUSES.map((status) => ({
            key: status,
            status,
            label: STATUS_PRESENTATION[status].label,
            count: byPlayedStatus[status] ?? 0,
        })),
    ];

    return (
        <section className={cardClass("p-5 sm:p-6", { padding: "none" })}>
            <h2 className="font-display text-base font-semibold text-content">
                {/* People, not logs: each counts once, by their furthest
                    log, so the shares sum to the whole. */}
                {formatCount(logCount)} {plural(logCount, "player")}
            </h2>
            {/* The figures under it say the same in words. */}
            <div
                aria-hidden
                className="mt-3.5 flex h-3.5 gap-[3px] overflow-hidden rounded-xs"
            >
                {GAME_STATUSES.map((status) => {
                    const count = byStatus[status] ?? 0;
                    return count > 0 ? (
                        <span
                            key={status}
                            // One in a thousand is still a sliver you can see.
                            className={cn(
                                "min-w-1 basis-0 transition-opacity duration-150",
                                FILL[status],
                                lit !== null && lit !== status && "opacity-30"
                            )}
                            style={{ flexGrow: count }}
                        />
                    ) : null;
                })}
            </div>
            <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
                {GAME_STATUSES.map((status) => {
                    const count = byStatus[status] ?? 0;
                    const opens = status === "played" && played > 0;
                    const shelf = (
                        <Shelf
                            status={status}
                            count={count}
                            share={shareOf(count)}
                            opens={opens}
                        />
                    );
                    const light = () => setLit(count > 0 ? status : null);
                    if (!opens) {
                        return (
                            <li
                                key={status}
                                onPointerEnter={light}
                                onPointerLeave={() => setLit(null)}
                            >
                                {shelf}
                            </li>
                        );
                    }
                    return (
                        <li
                            key={status}
                            className="relative"
                            onPointerEnter={(event) => {
                                light();
                                if (event.pointerType === "mouse")
                                    setOpen(true);
                            }}
                            onPointerLeave={(event) => {
                                setLit(null);
                                if (event.pointerType === "mouse")
                                    setOpen(false);
                            }}
                        >
                            <button
                                type="button"
                                onFocus={() => {
                                    if (!pressing.current) setOpen(true);
                                }}
                                onBlur={() => setOpen(false)}
                                onPointerDown={(event) => {
                                    pointer.current = event.pointerType;
                                    pressing.current = true;
                                }}
                                onClick={(event) => {
                                    pressing.current = false;
                                    // A mouse's click; its hover has it open.
                                    if (
                                        pointer.current === "mouse" &&
                                        event.detail > 0
                                    )
                                        return;
                                    setOpen((was) => !was);
                                }}
                                aria-expanded={open}
                                aria-controls="played-endings"
                                className="block w-full cursor-pointer rounded-xs"
                            >
                                {shelf}
                            </button>
                            {open && (
                                <ul
                                    id="played-endings"
                                    aria-label="How the plays ended"
                                    className={popoverClass(
                                        "absolute top-full left-0 z-20 mt-1.5 w-64 p-1.5 [--pop-origin:top_left]"
                                    )}
                                >
                                    {/* Shares of the plays, not of every
                                        log. */}
                                    {endings.map((ending) => {
                                        const { icon: Mark, markTone } =
                                            STATUS_PRESENTATION[ending.status];
                                        return (
                                            <li
                                                key={ending.key}
                                                className="flex items-center gap-2.5 px-2 py-1.5 text-body-sm"
                                            >
                                                <Mark
                                                    size={14}
                                                    aria-hidden
                                                    className={cn(
                                                        "shrink-0",
                                                        markTone
                                                    )}
                                                />
                                                <span className="min-w-0 flex-1 truncate text-content">
                                                    {ending.label}
                                                </span>
                                                <span className="font-mono font-semibold text-content tabular-nums">
                                                    {formatCount(ending.count)}
                                                </span>
                                                <span className="w-10 text-right font-mono text-label-sm text-content-muted tabular-nums">
                                                    {formatPercent(
                                                        played === 0
                                                            ? 0
                                                            : ending.count /
                                                                  played
                                                    )}
                                                </span>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
};

export default CirculationPlate;
