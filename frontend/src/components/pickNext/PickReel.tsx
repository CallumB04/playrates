import {
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    type ReactNode,
} from "react";
import type { PickCandidate } from "@playrates/shared";
import { cn } from "../../lib/cn";
import ArtBackdrop from "../game/ArtBackdrop";
import GameCover from "../game/GameCover";
import { tick } from "../../lib/pickNext/reelSound";

/** How long the reel runs, and how it slows: fast off the mark, then a
 *  long crawl past the last few covers, as a case opens. */
const SPIN_MS = 5200;
const EASE = "cubic-bezier(0.06, 0.6, 0.1, 1)";
/** The pause on the pick before it's named, long enough for it to pop. */
const HOLD_MS = 1400;
/** Stopped a little off the middle, it locks over the edge and glides on
 *  to the middle, so the pick comes forward where the marker was. */
const SNAP_MS = 420;
const SNAP_EASE = "cubic-bezier(0.25, 1, 0.5, 1)";
/** Where a waiting reel stands: a cover between the notches, with more
 *  either side of it. */
const START = 2;

/**
 * The covers in a row on a dark screen, behind a marker. Waiting, it
 * stands at its start; spun, it runs along and slows to a stop on the
 * pick, a little off its middle so it isn't the same stop every time.
 * Stopped, the rest fall away, the pick jumps forward, and its own art
 * lights the screen.
 */
const PickReel = ({
    reel,
    landAt,
    mode,
    onLanded,
    children,
}: {
    reel: PickCandidate[];
    landAt: number;
    /** Standing at its start, running to the pick, or already on it. */
    mode: "idle" | "spin" | "landed";
    onLanded?: () => void;
    /** Over the whole reel while it waits: the way to spin it. */
    children?: ReactNode;
}) => {
    const box = useRef<HTMLDivElement>(null);
    const track = useRef<HTMLDivElement>(null);
    const [to, setTo] = useState<number | null>(null);
    const [moving, setMoving] = useState(false);
    const [stopped, setStopped] = useState(mode === "landed");
    // The pick's own middle, to snap to once the run has slowed to a stop.
    const [snapping, setSnapping] = useState(false);
    const middleOf = useRef<number | null>(null);

    useLayoutEffect(() => {
        const centre = (i: number) => {
            const cover = track.current?.children[i] as HTMLElement | undefined;
            return cover && box.current
                ? cover.offsetLeft +
                      cover.offsetWidth / 2 -
                      box.current.clientWidth / 2
                : null;
        };
        // Standing with a cover between the notches, and the spin setting
        // off from there, so nothing jumps as it starts.
        const start = centre(Math.min(START, reel.length - 1));
        if (mode === "idle") {
            setTo(start);
            return;
        }
        const middle = centre(landAt);
        if (middle === null) return;
        if (mode === "landed") {
            setTo(middle);
            return;
        }
        setTo(start);
        middleOf.current = middle;
        const width = (track.current!.children[landAt] as HTMLElement)
            .offsetWidth;
        const off = (Math.random() * 2 - 1) * width * 0.34;
        // Two frames: the strip is drawn at the start before it moves.
        let second = 0;
        const first = requestAnimationFrame(() => {
            second = requestAnimationFrame(() => {
                setMoving(true);
                setTo(middle + off);
            });
        });
        return () => {
            cancelAnimationFrame(first);
            cancelAnimationFrame(second);
        };
    }, [landAt, mode, reel.length]);

    // A tick each time a cover crosses the marker, read from where the
    // strip has actually got to, so it slows with the reel.
    useEffect(() => {
        if (mode !== "spin" || !moving || stopped) return;
        const strip = track.current;
        const first = strip?.children[0] as HTMLElement | undefined;
        if (!strip || !first || !box.current) return;
        const pitch = first.offsetWidth + 8;
        const centre = box.current.clientWidth / 2 - first.offsetLeft;
        const began = performance.now();
        let under = -1;
        // The cover under the marker lit as it passes, set straight on the
        // element: a render every frame would be wasted work.
        const light = (i: number, on: boolean) =>
            (strip.children[i] as HTMLElement | undefined)?.toggleAttribute(
                "data-under",
                on
            );
        let frame = requestAnimationFrame(function step(now) {
            const moved = -new DOMMatrixReadOnly(
                getComputedStyle(strip).transform
            ).m41;
            const at = Math.floor((moved + centre) / pitch);
            if (at !== under) {
                if (under !== -1) {
                    tick(Math.min(1, (now - began) / SPIN_MS));
                    light(under, false);
                }
                light(at, true);
            }
            under = at;
            frame = requestAnimationFrame(step);
        });
        return () => {
            cancelAnimationFrame(frame);
            light(under, false);
        };
    }, [mode, moving, stopped]);

    useEffect(() => {
        if (!stopped || mode !== "spin" || !onLanded) return;
        const timer = window.setTimeout(onLanded, HOLD_MS);
        return () => window.clearTimeout(timer);
    }, [stopped, mode, onLanded]);

    const lit = stopped ? reel[landAt]?.game.artworkUrl : null;

    return (
        // Dark in both themes: a screen the covers are shown on, so the
        // light theme's pick is lit the same way.
        <div className="relative isolate overflow-hidden rounded-lg bg-(--ink-950) shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]">
            <ArtBackdrop url={lit} fade="screen" slow />
            <div
                ref={box}
                aria-hidden
                className="relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_18%,black_82%,transparent)] py-5 sm:py-6"
            >
                <div
                    ref={track}
                    onTransitionEnd={(e) => {
                        if (e.target !== track.current) return;
                        const middle = middleOf.current;
                        if (snapping || middle === null || to === middle) {
                            setStopped(true);
                            return;
                        }
                        // The run has stopped off the middle: lock on.
                        tick(1);
                        setSnapping(true);
                        setTo(middle);
                    }}
                    className="flex w-max gap-2 px-2 will-change-transform"
                    style={{
                        transform: `translateX(${-(to ?? 0)}px)`,
                        transition: snapping
                            ? `transform ${SNAP_MS}ms ${SNAP_EASE}`
                            : moving
                              ? `transform ${SPIN_MS}ms ${EASE}`
                              : undefined,
                    }}
                >
                    {reel.map((c, i) =>
                        stopped && i === landAt ? (
                            <span
                                key={i}
                                className="relative shrink-0 animate-pick-pop"
                            >
                                <GameCover
                                    coverUrl={c.game.coverUrl}
                                    title=""
                                    sizes="104px"
                                    className="aspect-3/4 w-[84px] rounded-sm bg-(--ink-800) shadow-[0_16px_40px_rgb(0_0_0/0.65)] ring-1 ring-white/25 sm:w-[104px]"
                                />
                                {/* A light catching it once, as it comes
                                    forward. */}
                                <span className="absolute inset-0 overflow-hidden rounded-sm motion-reduce:hidden">
                                    <span className="absolute inset-0 animate-pick-shine bg-[linear-gradient(105deg,transparent_35%,rgb(255_255_255/0.28)_50%,transparent_65%)]" />
                                </span>
                            </span>
                        ) : (
                            <GameCover
                                key={i}
                                coverUrl={c.game.coverUrl}
                                title=""
                                sizes="104px"
                                className={cn(
                                    "aspect-3/4 w-[84px] shrink-0 rounded-sm bg-(--ink-800) sm:w-[104px]",
                                    stopped
                                        ? "opacity-0 transition-opacity duration-700"
                                        : mode === "idle"
                                          ? "opacity-75"
                                          : "opacity-55 brightness-90 transition-[opacity,filter] duration-150 data-under:opacity-100 data-under:brightness-110"
                                )}
                            />
                        )
                    )}
                </div>
            </div>
            {/* The marker: a line through the middle, notched at each end,
                gone once it has done its job. */}
            <div
                aria-hidden
                className={cn(
                    "pointer-events-none absolute inset-y-0 left-1/2 flex -translate-x-1/2 flex-col items-center transition-opacity duration-200",
                    stopped && "opacity-0"
                )}
            >
                <span className="size-0 border-x-[7px] border-t-[9px] border-x-transparent border-t-brand" />
                {/* Waiting, only the notches, so the line doesn't cut
                    through the way to spin. */}
                <span
                    className={cn(
                        "w-0.5 flex-1 bg-brand shadow-[0_0_12px_var(--color-brand)]",
                        mode === "idle" && "opacity-0"
                    )}
                />
                <span className="size-0 border-x-[7px] border-b-[9px] border-x-transparent border-b-brand" />
            </div>
            {children}
        </div>
    );
};

export default PickReel;
