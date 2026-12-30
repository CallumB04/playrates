import { memo, useEffect, useRef } from "react";
import type { PickCandidate } from "@playrates/shared";
import GameCover from "../game/GameCover";
import { REEL_START } from "../../lib/pickNext/pick";
import {
    coverAt,
    HOLD_MS,
    placeAt,
    SNAP_MS,
    SPIN_MS,
    stripAt,
} from "../../lib/pickNext/reelMotion";
import { tick } from "../../lib/pickNext/reelSound";

/**
 * The covers in a row, each growing as it passes between the marks in the
 * middle. Waiting, it stands at its start; given somewhere to land, it
 * runs there and slows to a stop.
 *
 * Moved from script, a frame at a time, as the covers change size with
 * where the strip has got to. React never sees it move.
 */
const PickReel = memo(
    ({
        reel,
        landAt,
        onLanded,
    }: {
        reel: PickCandidate[];
        /** Null while it waits. */
        landAt: number | null;
        onLanded: () => void;
    }) => {
        const strip = useRef<HTMLDivElement>(null);

        useEffect(() => {
            const el = strip.current;
            if (!el || landAt === null) return;
            const covers = el.children as HTMLCollectionOf<HTMLElement>;
            // Not the same stop every time.
            const stop = landAt + (Math.random() * 2 - 1) * 0.34;
            let began: number | null = null;
            let last = REEL_START;
            let timer = 0;
            let frame = requestAnimationFrame(function step(now) {
                began ??= now;
                const ms = now - began;
                const place = placeAt(ms, REEL_START, stop, landAt);
                el.style.transform = stripAt(place);
                // Every cover passed since the last frame, and those
                // either side of the middle now.
                const from = Math.max(0, Math.floor(Math.min(last, place)) - 1);
                const to = Math.min(
                    covers.length - 1,
                    Math.ceil(Math.max(last, place)) + 1
                );
                for (let i = from; i <= to; i += 1)
                    Object.assign(covers[i]!.style, coverAt(i, place));
                if (Math.round(place) !== Math.round(last))
                    tick(Math.min(1, ms / SPIN_MS));
                last = place;
                if (ms < SPIN_MS + SNAP_MS) {
                    frame = requestAnimationFrame(step);
                    return;
                }
                tick(1);
                timer = window.setTimeout(onLanded, HOLD_MS);
            });
            return () => {
                cancelAnimationFrame(frame);
                window.clearTimeout(timer);
            };
        }, [landAt, onLanded]);

        return (
            <div
                aria-hidden
                className="absolute inset-0 flex items-center overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]"
            >
                <div
                    ref={strip}
                    className="ml-[50%] flex w-max shrink-0 gap-(--gap)"
                    style={{
                        transform: stripAt(REEL_START),
                        willChange: landAt === null ? undefined : "transform",
                    }}
                >
                    {reel.map((c, i) => (
                        <div
                            key={i}
                            className="relative w-(--w) shrink-0"
                            style={coverAt(i, REEL_START)}
                        >
                            <GameCover
                                coverUrl={c.game.coverUrl}
                                title=""
                                sizes="240px"
                                priority
                                className="aspect-3/4 w-full rounded-md bg-(--ink-800)"
                            />
                        </div>
                    ))}
                </div>
                {/* The marks: a frame the covers grow to fill as they
                    pass. */}
                <span className="pointer-events-none absolute left-1/2 z-10 aspect-3/4 w-[calc(var(--w)*1.4)] -translate-x-1/2 rounded-lg outline-3 outline-offset-4 outline-brand" />
            </div>
        );
    }
);
PickReel.displayName = "PickReel";

export default PickReel;
