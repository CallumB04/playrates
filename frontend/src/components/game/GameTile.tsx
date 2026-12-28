import { Link } from "react-router-dom";
import {
    useEffect,
    useId,
    useRef,
    useState,
    type ComponentType,
    type ReactNode,
    type SVGProps,
} from "react";
import { Check, EllipsisVertical, Plus } from "lucide-react";
import { cn } from "../../lib/cn";
import { TILE_RING, type TileRing } from "./tileRing";
import {
    STATUS_PRESENTATION,
    type DisplayStatus,
} from "../../constants/gameStatus";
import type { Platform } from "@playrates/shared";
import GameCover from "./GameCover";
import { usePrefetchGame } from "../../hooks/queries/useGames";
import PlatformMarks from "./PlatformMarks";
import StatusMark, {
    MARK_CORNER,
    MARK_DISC,
    StatusGlyph,
} from "../ui/StatusMark";
import RatingBadge from "../ui/RatingBadge";
import Popup from "../ui/Popup";
import Button from "../ui/Button";

export interface TileAction {
    key: string;
    label: string;
    /** What it's called aloud, naming the game: a grid of "Add to wishlist"
     *  buttons says nothing by ear. The label and the title without it. */
    name?: string;
    /** An icon action may return its request. The tile holds every other
     *  action still until it settles — a second quick-add sent while the
     *  first was out used to race it — and a rejection hands them back. */
    onSelect: () => void | Promise<unknown>;
    /** The first action is the loud one; the rest are outlines. */
    tone?: "primary" | "secondary" | "danger";
    /** Renders as a square icon button rather than a full-width row. */
    icon?: ComponentType<SVGProps<SVGSVGElement> & { size?: number | string }>;
    /** What an icon action's button says once it has worked. */
    doneLabel?: string;
    /** The hue its check lands in once it has: the status it set, from
     *  STATUS_PRESENTATION's onMediaTone. */
    doneTone?: string;
    /** The icon for a phone's standing button when this is the tile's only
     *  action, so it says what it does. With several, a phone gets them all
     *  in a sheet instead. */
    standing?: ComponentType<
        SVGProps<SVGSVGElement> & { size?: number | string }
    >;
}

/** A quick-add in flight, then landed. The icons are kept as they were when
 *  it was pressed: the page swaps them for View and Edit as soon as the log
 *  exists, which would pull the button out from under its own confirmation. */
interface Busy {
    key: string;
    phase: "pending" | "done";
    icons: TileAction[];
    /** The request has come back. Until then the other actions stay held,
     *  even with "done" already showing, so two saves can't race. */
    settled?: boolean;
}

/** Long enough to read "On your wishlist" before the tile moves on. */
const DONE_HOLD_MS = 1400;

interface GameTileProps {
    gameId: number;
    title: string;
    coverUrl: string | null;
    /** Platform marks on the left of the line under the cover. */
    platformSlugs?: string[];
    platforms?: Platform[];
    /** A rating for the line under the cover — the viewer's own, or the
     *  community average where that is what the shelf is ordered by. */
    rating?: number | null;
    /** The rating is the community average, shown to two decimals. */
    ratingIsAverage?: boolean;
    /** A muted figure for the right of the line when there is no rating to
     *  show, a release year for instance. */
    footValue?: ReactNode;
    /** Its mark hangs on the cover's corner: the viewer's own status. */
    status?: DisplayStatus | null;
    /** A line under the title, e.g. "Your log · 8.5 · 31h". */
    meta?: string;
    actions?: TileAction[];
    /** Fewer platform marks below `sm`, for grids too narrow to hold
     *  three of them and the figure. */
    narrowFoot?: boolean;
    /** Two lines of title at most, for a rail of six where a third left
     *  the hover buttons no room. */
    shortTitle?: boolean;
    ring?: TileRing;
    /** Set in the middle of the cover: what the tile stands for when that
     *  isn't the game itself, a mod in it or a team that plays it. */
    emblem?: ReactNode;
}

const ACTION_TONE = {
    primary:
        "bg-action text-action-ink border-action-edge hover:bg-action-hover active:bg-action-active",
    /* No rule: an outline over box art read as a sticker. The scrim alone
       parts it from the art. */
    secondary:
        "border-transparent bg-media-scrim-strong text-content-on-media backdrop-blur-sm hover:bg-overlay-chip-light active:bg-overlay-chip-light",
    danger: "bg-destructive text-destructive-ink border-destructive hover:bg-destructive-hover active:bg-destructive-active",
} as const;

/** The shelf tile: box art, one line underneath, actions over it on hover. */
const GameTile = ({
    gameId,
    title,
    coverUrl,
    platformSlugs,
    platforms,
    rating,
    ratingIsAverage = false,
    footValue,
    status,
    meta,
    actions = [],
    narrowFoot = false,
    shortTitle = false,
    ring,
    emblem,
}: GameTileProps) => {
    const rows = actions.filter((a) => !a.icon);
    const [busy, setBusy] = useState<Busy | null>(null);

    /* A pointer resting on a tile is a click on its way, so the game starts
       loading then. The pause stops a sweep across a rail from fetching
       every game it passes. */
    const prefetchGame = usePrefetchGame();
    const intent = useRef<ReturnType<typeof setTimeout>>(undefined);
    const prefetchSoon = () => {
        clearTimeout(intent.current);
        intent.current = setTimeout(() => void prefetchGame(gameId), 120);
    };
    const cancelPrefetch = () => clearTimeout(intent.current);
    useEffect(() => cancelPrefetch, []);
    const icons = busy?.icons ?? actions.filter((a) => a.icon);

    useEffect(() => {
        if (busy?.phase !== "done" || !busy.settled) return;
        const timer = setTimeout(() => setBusy(null), DONE_HOLD_MS);
        return () => clearTimeout(timer);
    }, [busy?.phase, busy?.settled]);

    /* Done the moment it's pressed: adding to a shelf almost never fails,
       and waiting on the round trip made a tap look ignored. If it does
       fail, the page says so and the buttons come back. */
    const quickAdd = async (action: TileAction) => {
        if (busy) return;
        setBusy({ key: action.key, phase: "done", icons });
        try {
            await action.onSelect();
            setBusy((current) => current && { ...current, settled: true });
        } catch {
            setBusy(null);
        }
    };

    /* With more than one action a phone gets them all in a sheet: one
       standing button cannot both view someone's log and add it to yours,
       and the shelf quick-adds are otherwise hover-only. A lone action is
       pressed directly, with an icon that says what it does. */
    const [sheetOpen, setSheetOpen] = useState(false);
    const sheetTitleId = useId();
    const several = actions.length > 1;
    const primary = rows[0] ?? icons[0];
    const nameOf = (action: TileAction) =>
        action.name ?? `${action.label}: ${title}`;
    // Nothing logged and only ways to add it, so it's a plus.
    const adding = !status && !actions.some((a) => a.key === "view");
    const PrimaryIcon = several
        ? adding
            ? Plus
            : EllipsisVertical
        : (primary?.standing ?? primary?.icon ?? Plus);
    /* A cover says its own name, so the words wait for a pointer or focus.
       With no art there's nothing else to go by, so they stay. */
    const wordless = !!coverUrl && !busy;

    return (
        <div className="group/tile">
            {/* Holds the corner mark, which hangs outside the cover's clip. */}
            <div className="relative">
                {/* The cover is the link, and the buttons sit over it beside
                the link rather than in it: a button inside a link is
                announced as both, and pressing it was half a navigation. */}
                <div
                    className={cn(
                        "relative aspect-3/4 cover-press overflow-hidden rounded-md bg-surface-media shadow-cover group-hover/tile:shadow-cover-hover",
                        // Drawn on the frame: the link's own ring would be cut
                        // off by the frame's rounded clip.
                        "has-[>a:focus-visible]:outline-2 has-[>a:focus-visible]:outline-offset-2 has-[>a:focus-visible]:outline-brand",
                        ring && TILE_RING[ring]
                    )}
                >
                    <Link
                        to={`/game/${gameId}`}
                        aria-label={[
                            title,
                            status && STATUS_PRESENTATION[status].label,
                            meta,
                        ]
                            .filter(Boolean)
                            .join(", ")}
                        onMouseEnter={prefetchSoon}
                        onMouseLeave={cancelPrefetch}
                        onFocus={prefetchSoon}
                        onTouchStart={() => void prefetchGame(gameId)}
                        className="absolute inset-0 block focus-visible:outline-none"
                    >
                        <GameCover
                            coverUrl={coverUrl}
                            title={title}
                            className="size-full"
                        />
                        {/* Stood aside while the tile's own buttons are up. */}
                        {emblem && (
                            <span
                                aria-hidden
                                className="pointer-events-none absolute inset-x-0 top-1/2 grid -translate-y-1/2 place-items-center transition-opacity duration-300 group-focus-within/tile:opacity-0 group-hover/tile:opacity-0"
                            >
                                {emblem}
                            </span>
                        )}

                        {/* A wash on hover, so buttons read against pale box art. */}
                        {actions.length > 0 && (
                            <span
                                aria-hidden
                                className={cn(
                                    "absolute inset-0 bg-overlay-tile transition-opacity duration-500 ease-[var(--ease-glide)] group-focus-within/tile:opacity-100 group-hover/tile:opacity-100",
                                    busy ? "opacity-100" : "opacity-0"
                                )}
                            />
                        )}
                    </Link>
                    {/* Clicks pass through to the link beneath, but for the
                    buttons'. */}
                    <span
                        className={cn(
                            "pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-overlay-tile via-overlay-tile/80 to-transparent p-2.5 pt-12 [&_button]:pointer-events-auto",
                            wordless &&
                                "opacity-0 transition-opacity duration-300 group-focus-within/tile:opacity-100 group-hover/tile:opacity-100"
                        )}
                    >
                        {actions.length > 0 && (
                            /* 0fr to 1fr animates an auto height, so the actions
                           make room rather than popping in. */
                            <span
                                className={cn(
                                    "grid transition-[grid-template-rows,margin] duration-500 ease-[var(--ease-glide)] group-focus-within/tile:mb-2 group-focus-within/tile:grid-rows-[1fr] group-hover/tile:mb-2 group-hover/tile:grid-rows-[1fr]",
                                    // Stays open while a quick-add is out, even if the pointer leaves.
                                    busy
                                        ? "mb-2 grid-rows-[1fr]"
                                        : "mb-0 grid-rows-[0fr]"
                                )}
                            >
                                <span
                                    className={cn(
                                        "flex min-h-0 flex-col overflow-hidden transition-[opacity,transform] duration-500 ease-[var(--ease-glide)] group-focus-within/tile:translate-y-0 group-focus-within/tile:opacity-100 group-hover/tile:translate-y-0 group-hover/tile:opacity-100",
                                        busy
                                            ? "translate-y-0 opacity-100"
                                            : "translate-y-1.5 opacity-0"
                                    )}
                                >
                                    {rows.length > 0 && (
                                        /* Folds away while a quick-add is out: nothing
                                       else on the tile should be pressable then. */
                                        <span
                                            className={cn(
                                                "grid transition-[grid-template-rows,opacity] duration-300 ease-[var(--ease-glide)]",
                                                busy
                                                    ? "grid-rows-[0fr] opacity-0"
                                                    : "grid-rows-[1fr]"
                                            )}
                                            aria-hidden={
                                                busy ? true : undefined
                                            }
                                        >
                                            <span
                                                className={cn(
                                                    "flex min-h-0 flex-col gap-1.5 overflow-hidden",
                                                    icons.length > 0 && "pb-1.5"
                                                )}
                                            >
                                                {rows.map((action) => (
                                                    <button
                                                        key={action.key}
                                                        type="button"
                                                        disabled={!!busy}
                                                        tabIndex={
                                                            busy
                                                                ? -1
                                                                : undefined
                                                        }
                                                        aria-label={nameOf(
                                                            action
                                                        )}
                                                        onClick={() =>
                                                            void action.onSelect()
                                                        }
                                                        className={cn(
                                                            "w-full cursor-pointer rounded-sm border px-2 py-1.5 text-stamp font-medium lift",
                                                            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-content-on-media",
                                                            ACTION_TONE[
                                                                action.tone ??
                                                                    "secondary"
                                                            ]
                                                        )}
                                                    >
                                                        {action.label}
                                                    </button>
                                                ))}
                                            </span>
                                        </span>
                                    )}

                                    {icons.length > 0 && (
                                        <span
                                            className={cn(
                                                "flex transition-[gap] duration-300 ease-[var(--ease-glide)]",
                                                busy ? "gap-0" : "gap-1.5"
                                            )}
                                        >
                                            {icons.map((action) => {
                                                const Icon = action.icon!;
                                                const active =
                                                    busy?.key === action.key;
                                                const folded =
                                                    !!busy && !active;
                                                const done =
                                                    active &&
                                                    busy.phase === "done";
                                                return (
                                                    <button
                                                        key={action.key}
                                                        type="button"
                                                        title={action.label}
                                                        aria-label={
                                                            done
                                                                ? (action.doneLabel ??
                                                                  action.label)
                                                                : nameOf(action)
                                                        }
                                                        aria-busy={
                                                            active && !done
                                                                ? true
                                                                : undefined
                                                        }
                                                        aria-hidden={
                                                            folded
                                                                ? true
                                                                : undefined
                                                        }
                                                        tabIndex={
                                                            folded
                                                                ? -1
                                                                : undefined
                                                        }
                                                        disabled={!!busy}
                                                        onClick={() =>
                                                            void quickAdd(
                                                                action
                                                            )
                                                        }
                                                        className={cn(
                                                            "flex min-w-0 items-center justify-center gap-1.5 overflow-hidden rounded-sm border py-1.5 text-stamp font-medium whitespace-nowrap",
                                                            "transition-[flex-grow,opacity,background-color,border-color,color,padding] duration-300 ease-[var(--ease-glide)]",
                                                            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-content-on-media",
                                                            // The others give their room to the one pressed.
                                                            folded
                                                                ? "flex-[0_1_0%] border-transparent px-0 opacity-0"
                                                                : "flex-1 px-2",
                                                            !busy &&
                                                                cn(
                                                                    "cursor-pointer lift",
                                                                    ACTION_TONE[
                                                                        action.tone ??
                                                                            "secondary"
                                                                    ]
                                                                ),
                                                            active &&
                                                                !done &&
                                                                "sweep cursor-wait border-transparent bg-media-scrim-strong text-content-on-media",
                                                            done &&
                                                                "animate-stamp cursor-default border-transparent bg-overlay-chip-light text-content-on-media backdrop-blur-sm"
                                                        )}
                                                    >
                                                        {done ? (
                                                            <Check
                                                                size={14}
                                                                strokeWidth={
                                                                    2.5
                                                                }
                                                                aria-hidden
                                                                className={cn(
                                                                    "shrink-0 animate-stamp",
                                                                    action.doneTone
                                                                )}
                                                            />
                                                        ) : (
                                                            <Icon
                                                                size={14}
                                                                aria-hidden
                                                                className="shrink-0"
                                                            />
                                                        )}
                                                        {active && (
                                                            <span
                                                                key={busy.phase}
                                                                className="min-w-0 animate-label-in truncate"
                                                            >
                                                                {done
                                                                    ? (action.doneLabel ??
                                                                      action.label)
                                                                    : action.label}
                                                            </span>
                                                        )}
                                                    </button>
                                                );
                                            })}
                                        </span>
                                    )}
                                </span>
                            </span>
                        )}

                        {/* Capped, so a long title never climbs into the
                        standing button at the top of a phone's cover. */}
                        <span
                            // The link says it, with the meta.
                            aria-hidden
                            className={cn(
                                "line-clamp-2 text-label leading-tight font-medium text-content-on-media",
                                !shortTitle && "sm:line-clamp-3"
                            )}
                        >
                            {title}
                        </span>
                        {meta && (
                            // One line of whole parts: what doesn't fit is left
                            // off rather than cut to "Your…".
                            <span
                                aria-hidden
                                className="mt-1 flex h-[1lh] flex-wrap gap-x-1 overflow-hidden text-stamp text-content-on-media/70"
                            >
                                {meta.split(" · ").map((part, i) => (
                                    <span key={i} className="whitespace-nowrap">
                                        {i > 0 && "· "}
                                        {part}
                                    </span>
                                ))}
                            </span>
                        )}
                    </span>
                </div>
                {/* The rows above open on hover, which a touch screen can't ask
                for, so there the mark is the button: it says what's logged,
                and opens what can be done. */}
                {primary && (
                    <button
                        type="button"
                        aria-label={
                            several ? `Actions for ${title}` : nameOf(primary)
                        }
                        aria-haspopup={several ? "dialog" : undefined}
                        disabled={!!busy}
                        onClick={() => {
                            if (several) setSheetOpen(true);
                            else void primary.onSelect();
                        }}
                        className={cn(
                            MARK_CORNER,
                            MARK_DISC,
                            // 44px to press around a 26px disc, reaching in over
                            // the cover more than out over its neighbour.
                            "before:absolute before:-top-1.5 before:-right-1.5 before:size-11 before:content-['']",
                            "active:bg-action active:text-action-ink",
                            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                            "sm:hidden"
                        )}
                    >
                        {status ? (
                            <StatusGlyph status={status} />
                        ) : (
                            <PrimaryIcon size={15} aria-hidden />
                        )}
                    </button>
                )}
                {status && (
                    <StatusMark
                        status={status}
                        // The link says it.
                        named={false}
                        className={cn(MARK_CORNER, primary && "max-sm:hidden")}
                    />
                )}
            </div>

            {(platformSlugs || rating !== undefined || footValue) && (
                // Held at the marks' height without any, so a game with no
                // platforms yet sits level with the rest of its row.
                <div
                    className={cn(
                        "mt-2 flex min-h-[13px] items-center",
                        narrowFoot ? "gap-0.5 sm:gap-1" : "gap-1"
                    )}
                >
                    {/* Three, not four: the figure beside them is the
                        reason the tile is in this rail, so it gets the room.
                        Two in a narrow grid, where three and a "+n" ran
                        into the year. */}
                    <PlatformMarks
                        slugs={platformSlugs ?? []}
                        platforms={platforms ?? []}
                        max={narrowFoot ? 2 : 3}
                        // One whole mark on a phone's narrow grid, never one
                        // and half of another: two and the figure don't fit.
                        className={cn(
                            "shrink-0 text-content-muted",
                            narrowFoot &&
                                "max-sm:[&>:nth-child(n+2):not(.sr-only)]:hidden"
                        )}
                    />
                    <span
                        className={cn(
                            "flex-1",
                            narrowFoot ? "min-w-1 sm:min-w-3" : "min-w-3"
                        )}
                        aria-hidden="true"
                    />
                    {rating === undefined ? (
                        <span
                            className={cn(
                                "shrink-0 font-mono text-figure-sm whitespace-nowrap text-content-muted"
                            )}
                        >
                            {footValue ?? ""}
                        </span>
                    ) : (
                        <RatingBadge
                            value={rating}
                            average={ratingIsAverage}
                            className="shrink-0 whitespace-nowrap"
                        />
                    )}
                </div>
            )}

            {sheetOpen && (
                <Popup
                    onClose={() => setSheetOpen(false)}
                    titleId={sheetTitleId}
                    width="w-full sm:max-w-sm"
                    title={title}
                    cover={coverUrl}
                >
                    <div className="flex flex-col gap-2">
                        {actions.map((action) => {
                            const Icon = action.icon ?? action.standing;
                            return (
                                <Button
                                    key={action.key}
                                    variant={
                                        action.tone === "primary"
                                            ? "primary"
                                            : "secondary"
                                    }
                                    size="touch"
                                    className="w-full"
                                    onClick={() => {
                                        setSheetOpen(false);
                                        void action.onSelect();
                                    }}
                                >
                                    {Icon && <Icon size={16} aria-hidden />}
                                    {action.label}
                                </Button>
                            );
                        })}
                    </div>
                </Popup>
            )}
        </div>
    );
};

export default GameTile;
