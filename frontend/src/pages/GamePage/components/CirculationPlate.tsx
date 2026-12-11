import { useRef, useState } from "react";
import { cardClass } from "../../../components/ui/cardClass";
import { popoverClass } from "../../../components/ui/popover";
import {
    GAME_STATUSES,
    PLAYED_STATUSES,
    STATUS_PRESENTATION,
    type DisplayStatus,
} from "../../../constants/gameStatus";
import { formatCount, formatPercent } from "../../../lib/format";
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
const TINT: Record<DisplayStatus, string> = {
    played: "bg-status-played-quiet",
    playing: "bg-status-playing-quiet",
    backlog: "bg-status-backlog-quiet",
    wishlist: "bg-status-wishlist-quiet",
    finished: "bg-status-finished-quiet",
    mastered: "bg-status-mastered-quiet",
    shelved: "bg-status-shelved-quiet",
    retired: "bg-status-retired-quiet",
};

/** A row filled to its share in its status's tint, the figures over it. */
const ShareRow = ({
    status,
    count,
    share,
}: {
    status: DisplayStatus;
    count: number;
    share: number;
}) => {
    const { label, icon: Mark, markTone } = STATUS_PRESENTATION[status];
    return (
        <span className="relative block overflow-hidden rounded-md bg-surface-sunken">
            <span
                aria-hidden
                className={cn("absolute inset-y-0 left-0", TINT[status])}
                style={{ width: `${Math.min(1, share) * 100}%` }}
            />
            <span className="relative flex min-h-11 items-center gap-2.5 px-3 py-2">
                <Mark
                    size={15}
                    aria-hidden
                    className={cn("shrink-0", markTone)}
                />
                <span className="min-w-0 flex-1 truncate text-left text-body-sm font-medium text-content">
                    {label}
                </span>
                <span className="font-mono text-body-sm font-semibold text-content tabular-nums">
                    {formatCount(count)}
                </span>
                <span className="w-10 text-right font-mono text-label-sm text-content-muted tabular-nums">
                    {formatPercent(share)}
                </span>
            </span>
        </span>
    );
};

/** How the shelves hold this game, a row a state. Played shows how those
 *  plays ended over it: on hover, or a tap where there's no hover. */
const CirculationPlate = ({
    byStatus,
    byPlayedStatus,
    logCount,
}: CirculationPlateProps) => {
    const [open, setOpen] = useState(false);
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
        <section className={cardClass("px-5 py-5", { padding: "none" })}>
            <h2 className="mb-3 text-label text-content-muted">
                {/* People, not logs: each counts once, by their furthest
                    log, so the shares sum to the whole. */}
                {formatCount(logCount)} {logCount === 1 ? "player" : "players"}
            </h2>
            <ul className="space-y-1.5">
                {GAME_STATUSES.map((status) => {
                    const count = byStatus[status] ?? 0;
                    const row = (
                        <ShareRow
                            status={status}
                            count={count}
                            share={shareOf(count)}
                        />
                    );
                    if (status !== "played" || played === 0) {
                        return <li key={status}>{row}</li>;
                    }
                    return (
                        <li
                            key={status}
                            className="relative"
                            onPointerEnter={(event) => {
                                if (event.pointerType === "mouse")
                                    setOpen(true);
                            }}
                            onPointerLeave={(event) => {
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
                                className="block w-full cursor-pointer rounded-md"
                            >
                                {row}
                            </button>
                            {open && (
                                <ul
                                    id="played-endings"
                                    aria-label="How the plays ended"
                                    className={popoverClass(
                                        "absolute top-full right-0 z-20 mt-1.5 w-64 p-1.5 [--pop-origin:top_right]"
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
