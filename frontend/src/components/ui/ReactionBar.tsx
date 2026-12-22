import {
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { Lock, SmilePlus } from "lucide-react";
import {
    DEFAULT_REACTION,
    REACTIONS,
    type ReactionCount,
    type ReactionKey,
} from "@playrates/shared";
import ReactionIcon from "../progress/ReactionIcon";
import { REACTION_COLOURS } from "../progress/reactionIcons";
import { useProgressQuery } from "../../hooks/queries/useProgress";
import { useDismiss } from "../../hooks/useDismiss";
import {
    applyReaction,
    countOf,
    gridStep,
    reactionOrder,
    shownReactions,
    type ReactionView,
} from "../../lib/reactions";
import { cn } from "../../lib/cn";
import { formatCountOf } from "../../lib/format";
import { saveErrorMessage } from "../../lib/saveErrors";
import { useNotify } from "../../contexts/NotificationContext";
import { floatBeside, popoverClass } from "./popover";
import { ItemSheetFor } from "../shop/ItemSheet";

interface ReactionBarProps {
    voteCount: number;
    myReaction: ReactionKey | null;
    reactions: ReactionCount[];
    /** Return the request's promise, and the bar takes the reaction back if
     *  it fails. */
    onReact: (reaction: ReactionKey) => unknown;
    /** Set when the viewer cannot react, and says why: the counts still
     *  show, so a signed-out viewer or the author can read them. */
    disabledReason?: string | null;
    /** What is being reacted to, for the labels. */
    noun?: string;
    /** Whose it is, so a page of them doesn't read as the same button over
     *  and over. */
    by?: string;
    /** Which edge the picker hangs from: the bar's right, where the bar
     *  sits at the right of its row, so it opens over the page. */
    align?: "start" | "end";
    className?: string;
}

const defOf = (key: ReactionKey) => REACTIONS.find((r) => r.key === key)!;

/** The shop item that unlocks a reaction, for one that's bought. */
const itemOf = (key: ReactionKey): string | null => {
    const def = defOf(key);
    return "item" in def ? def.item : null;
};

/** Where a locked reaction comes from, said short. */
const lockText = (key: ReactionKey) => {
    const def = defOf(key);
    return "level" in def ? `Level ${def.level}` : "Shop";
};

/** A wash of a reaction's colour, for the one that's yours. */
const tint = (key: string) => {
    const colour = REACTION_COLOURS[key] ?? "var(--brand)";
    return {
        borderColor: colour,
        background: `color-mix(in srgb, ${colour} 14%, transparent)`,
    };
};

/* Everyone's from the start, so they show before progress has loaded. */
const EVERYDAY: string[] = REACTIONS.filter((r) => !("item" in r)).map(
    (r) => r.key
);

const COLUMNS = 4;
/** The picker's size, for placing it before it has drawn: four across,
 *  each named, about 62px a row, and the shop link under them. */
const PICKER = {
    width: 280,
    height: Math.ceil(REACTIONS.length / COLUMNS) * 62 + 50,
};

/* How many kinds show before the rest fold away: one row of 44px chips on a
   phone, more where they're smaller and there's room. */
const FOLD = { phone: 3, wide: 6 };

/* No display of its own: cn() doesn't merge, so a folded chip's "hidden"
   beside an "inline-flex" here would lose. */
const CHIP =
    "min-h-11 items-center gap-1 rounded-full border px-2.5 py-1 text-label-sm transition-colors lift sm:min-h-0 " +
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

/**
 * Reactions on a review or a post: each one someone has left, with
 * its count, and a plus that picks from the ones the viewer has unlocked.
 * With none left yet there's only the plus. One per person: the same again takes it back,
 * another swaps it.
 *
 * It answers the press at once rather than after the round trip: a reaction
 * that lands a second later reads as a missed tap, and gets pressed again.
 */
const ReactionBar = ({
    voteCount,
    myReaction,
    reactions,
    onReact,
    disabledReason,
    noun = "review",
    by,
    align = "start",
    className,
}: ReactionBarProps) => {
    const disabled = !!disabledReason;
    const target = by ? `${by}’s ${noun}` : `this ${noun}`;
    const { data: progress } = useProgressQuery(!disabled);
    const unlocked = new Set<string>(progress?.look.reactions ?? EVERYDAY);

    // What the press said, until the server's answer arrives as new props.
    const [pending, setPending] = useState<ReactionView | null>(null);
    const notify = useNotify();
    useEffect(() => setPending(null), [voteCount, myReaction, reactions]);
    const [picking, setPicking] = useState(false);
    const [unfolded, setUnfolded] = useState(false);
    // A bought reaction not yours yet: its popup, then the reaction.
    const [buying, setBuying] = useState<ReactionKey | null>(null);
    const wrap = useRef<HTMLDivElement>(null);
    const picker = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const options = useRef<(HTMLButtonElement | null)[]>([]);
    // The option that takes Tab: yours, or the first.
    const [active, setActive] = useState(0);
    // The picker is portalled, so it counts as inside too. Escape is its
    // own, so it can hand focus back.
    useDismiss([wrap, picker], () => setPicking(false), { enabled: picking });

    /* Fixed and portalled to the body: hung inside the bar, any card with
       overflow hidden around it cut it off. Portalled, it doesn't move with
       the bar, so it follows it. */
    const [anchor, setAnchor] = useState<DOMRect | null>(null);
    useEffect(() => {
        if (!picking) return setAnchor(null);
        const track = () => {
            const box = wrap.current?.getBoundingClientRect();
            if (box) setAnchor(box);
        };
        track();
        window.addEventListener("resize", track);
        window.addEventListener("scroll", track, true);
        return () => {
            window.removeEventListener("resize", track);
            window.removeEventListener("scroll", track, true);
        };
    }, [picking]);

    const shown = pending ?? { voteCount, myReaction, reactions };

    // Portalled to the end of the body, it would be out of the keyboard's
    // reach unless focus is carried in, and back out to the plus.
    useLayoutEffect(() => {
        if (picking && anchor) options.current[active]?.focus();
        // Only as it opens: arrows move focus themselves after that.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [picking, !!anchor]);
    const open = () => {
        const mine = REACTIONS.findIndex((r) => r.key === shown.myReaction);
        setActive(Math.max(0, mine));
        setPicking(true);
    };
    const close = () => {
        setPicking(false);
        trigger.current?.focus();
    };
    const onPickerKey = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            return close();
        }
        // Tab past either end leaves for the plus, not the end of the page.
        if (event.key === "Tab") {
            const first = event.target === options.current[active];
            const last = !options.current.includes(
                event.target as HTMLButtonElement
            );
            if ((first && event.shiftKey) || (last && !event.shiftKey)) {
                event.preventDefault();
                close();
            }
            return;
        }
        const index = options.current.indexOf(
            event.target as HTMLButtonElement
        );
        if (index < 0) return;
        const next = gridStep(index, event.key, REACTIONS.length, COLUMNS);
        if (next === null) return;
        event.preventDefault();
        setActive(next);
        options.current[next]?.focus();
    };

    const want = (reaction: ReactionKey) => {
        close();
        setBuying(reaction);
    };
    const press = (reaction: ReactionKey) => {
        if (picking) close();
        setPending(applyReaction(shown, reaction));
        Promise.resolve(onReact(reaction)).catch((error: unknown) => {
            setPending(null);
            notify(
                saveErrorMessage(
                    error,
                    "That reaction didn’t go through. Try again."
                ),
                "error"
            );
        });
    };

    // Only what someone has left, the upvote first: nothing reads as a
    // row of noughts.
    const chips = reactionOrder(shown);
    const onPhone = shownReactions(chips, shown.myReaction, FOLD.phone);
    const onWide = shownReactions(chips, shown.myReaction, FOLD.wide);
    const foldedOnPhone = unfolded ? 0 : chips.length - onPhone.size;
    const foldedOnWide = unfolded ? 0 : chips.length - onWide.size;
    if (chips.length === 0 && disabled) return null;

    return (
        <div
            ref={wrap}
            className={cn(
                "relative inline-flex flex-wrap items-center gap-1.5",
                className
            )}
        >
            {chips.map((key) => {
                const def = defOf(key);
                const mine = shown.myReaction === key;
                const count = countOf(shown, key);
                const locked = !disabled && !mine && !unlocked.has(key);
                // One someone else left that you could buy: buy it here.
                const buyable = locked && itemOf(key) !== null;
                const upvote = key === DEFAULT_REACTION;
                return (
                    <button
                        key={key}
                        type="button"
                        onClick={() => (buyable ? want(key) : press(key))}
                        disabled={disabled || (locked && !buyable)}
                        aria-pressed={mine}
                        aria-label={
                            disabled
                                ? `${upvote ? formatCountOf(count, "upvote") : `${count} ${def.label}`} on ${target}. ${disabledReason}`
                                : mine
                                  ? `Remove your ${upvote ? "upvote" : def.label} from ${target}`
                                  : upvote
                                    ? `Upvote ${target}, ${count} so far`
                                    : buyable
                                      ? `Get ${def.label}, ${count} so far`
                                      : `React ${def.label} to ${target}, ${count} so far`
                        }
                        title={
                            disabledReason ??
                            (locked
                                ? `${def.label}: ${lockText(key)}`
                                : def.label)
                        }
                        className={cn(
                            CHIP,
                            unfolded || onPhone.has(key)
                                ? "inline-flex"
                                : onWide.has(key)
                                  ? "hidden sm:inline-flex"
                                  : "hidden",
                            mine
                                ? "font-semibold text-content"
                                : "border-subtle text-content-muted hover:border-strong hover:text-content",
                            disabled || (locked && !buyable)
                                ? "cursor-not-allowed opacity-60"
                                : buyable
                                  ? "cursor-pointer opacity-60"
                                  : "cursor-pointer"
                        )}
                        // Yours takes on the reaction's own colour.
                        style={mine ? tint(key) : undefined}
                    >
                        <ReactionIcon reaction={key} size={16} />
                        <span className="font-mono tabular-nums">{count}</span>
                    </button>
                );
            })}

            {foldedOnPhone > 0 && (
                <button
                    type="button"
                    onClick={() => setUnfolded(true)}
                    aria-label={`Show all reactions to ${target}`}
                    className={cn(
                        CHIP,
                        "inline-flex cursor-pointer border-subtle font-mono text-content-muted tabular-nums hover:border-strong hover:text-content",
                        foldedOnWide === 0 && "sm:hidden"
                    )}
                >
                    <span className="sm:hidden">+{foldedOnPhone}</span>
                    <span className="hidden sm:inline">+{foldedOnWide}</span>
                </button>
            )}

            {!disabled && (
                <button
                    ref={trigger}
                    type="button"
                    onClick={() => (picking ? setPicking(false) : open())}
                    aria-expanded={picking}
                    aria-label={`Add a reaction to ${target}`}
                    className={cn(
                        CHIP,
                        "inline-flex min-w-11 cursor-pointer justify-center border-subtle text-content-muted hover:border-strong hover:text-content sm:min-w-0"
                    )}
                >
                    <SmilePlus size={15} aria-hidden />
                </button>
            )}

            {picking &&
                anchor &&
                createPortal(
                    <div
                        ref={picker}
                        role="dialog"
                        aria-label="Reactions"
                        onKeyDown={onPickerKey}
                        style={{
                            position: "fixed",
                            width: PICKER.width,
                            ...floatBeside(
                                anchor,
                                {
                                    width: window.innerWidth,
                                    height: window.innerHeight,
                                },
                                PICKER,
                                align
                            ),
                        }}
                        className={popoverClass("z-[60] p-2")}
                    >
                        <ul className="grid grid-cols-4 gap-1">
                            {REACTIONS.map((def, i) => {
                                const isOpen = unlocked.has(def.key);
                                const mine = shown.myReaction === def.key;
                                const buyable =
                                    !isOpen && itemOf(def.key) !== null;
                                const usable = isOpen || buyable;
                                return (
                                    <li key={def.key}>
                                        <button
                                            ref={(el) => {
                                                options.current[i] = el;
                                            }}
                                            type="button"
                                            tabIndex={i === active ? 0 : -1}
                                            // Not disabled: a locked one
                                            // stays in the arrows' path, so
                                            // it can say how it unlocks.
                                            aria-disabled={!usable || undefined}
                                            aria-pressed={mine}
                                            aria-label={
                                                isOpen
                                                    ? def.label
                                                    : buyable
                                                      ? `Get ${def.label}`
                                                      : `${def.label}, ${lockText(def.key)}`
                                            }
                                            title={
                                                isOpen
                                                    ? undefined
                                                    : `${def.label}: ${lockText(def.key)}`
                                            }
                                            onFocus={() => setActive(i)}
                                            onClick={() =>
                                                isOpen
                                                    ? press(def.key)
                                                    : buyable && want(def.key)
                                            }
                                            className={cn(
                                                "relative flex min-h-14 w-full cursor-pointer flex-col items-center justify-center gap-0.5 rounded-sm px-0.5 py-1 aria-disabled:cursor-not-allowed",
                                                "focus-visible:outline-2 focus-visible:outline-brand",
                                                !mine &&
                                                    usable &&
                                                    "hover:bg-surface-hover"
                                            )}
                                            style={
                                                mine ? tint(def.key) : undefined
                                            }
                                        >
                                            <ReactionIcon
                                                reaction={def.key}
                                                size={22}
                                                muted={!isOpen}
                                                className={cn(
                                                    !isOpen && "opacity-50"
                                                )}
                                            />
                                            <span
                                                aria-hidden
                                                className={cn(
                                                    "w-full truncate text-center text-[11px] leading-tight",
                                                    mine
                                                        ? "font-semibold text-content"
                                                        : "text-content-muted"
                                                )}
                                            >
                                                {def.label}
                                            </span>
                                            {!isOpen && (
                                                <Lock
                                                    size={10}
                                                    aria-hidden
                                                    className="absolute top-1 right-1 text-content-muted"
                                                />
                                            )}
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                        <Link
                            to="/shop"
                            className="mt-1.5 block rounded-sm px-1.5 py-1.5 text-center text-label-sm font-medium text-brand-text hover:bg-surface-hover"
                        >
                            More reactions in the shop
                        </Link>
                    </div>,
                    document.body
                )}
            {buying && (
                <ItemSheetFor
                    item={itemOf(buying)!}
                    onBought={() => press(buying)}
                    onClose={() => setBuying(null)}
                />
            )}
        </div>
    );
};

export default ReactionBar;
