import { useCallback, useEffect, useRef, useState } from "react";
import { igdbSized } from "@playrates/shared";
import { cn } from "../../lib/cn";

/* How much of the art shows, place by place, as a mask on the art itself:
   it fades into the card's own surface. By day that fade, from dark art to a
   white card, read as smoke: there a small card or a row goes without, and a
   large one is dark in both themes. Whole class strings, so the
   stylesheet keeps them. */
const FADES = {
    // Faint behind the words on a wide card, stronger to the right; on a
    // phone, fading down the card.
    side: "hidden dark:block dark:[mask-image:linear-gradient(to_bottom,rgb(0_0_0/0.3),rgb(0_0_0/0.12)_55%,rgb(0_0_0/0.05))] dark:sm:[mask-image:linear-gradient(to_right,transparent_30%,rgb(0_0_0/0.18)_60%,rgb(0_0_0/0.55))]",
    // Down the card at every width, for one too narrow to give the art a
    // side of its own. Gone at the foot, where the figures sit.
    down: "hidden dark:block dark:[mask-image:linear-gradient(to_bottom,rgb(0_0_0/0.3),rgb(0_0_0/0.1)_50%,transparent)]",
    // A row's right-hand end at every width: a row is too short to fade
    // down, and its words start at the left.
    row: "hidden dark:block dark:[mask-image:linear-gradient(to_right,transparent_40%,rgb(0_0_0/0.14)_72%,rgb(0_0_0/0.3))]",
    // A card in one picture, dark in both themes: held back at the left for
    // the words, all but whole at the right.
    poster: "[mask-image:linear-gradient(to_right,rgb(0_0_0/0.22),rgb(0_0_0/0.36)_55%,rgb(0_0_0/0.9))]",
    // Home's event band: gone under the name, strong at the far end,
    // behind the countdown and button, which stand on their own surfaces.
    banner: "[mask-image:linear-gradient(to_bottom,rgb(0_0_0/0.4),rgb(0_0_0/0.1)_55%,transparent)] md:[mask-image:linear-gradient(to_right,transparent_30%,rgb(0_0_0/0.35)_60%,rgb(0_0_0/0.75))]",
    // A tile's picture panel: a header fading down on a phone, a panel of
    // its own beside the words from sm, where it can show more.
    panel: "hidden dark:block dark:[mask-image:linear-gradient(to_bottom,rgb(0_0_0/0.6),rgb(0_0_0/0.25)_60%,transparent)] dark:sm:[mask-image:linear-gradient(to_right,rgb(0_0_0/0.5),rgb(0_0_0/0.2))]",
    // A whole screen, Wrapped's: the art lights the top and is gone by the
    // controls at the foot.
    stage: "opacity-20 dark:opacity-100 dark:[mask-image:linear-gradient(to_bottom,rgb(0_0_0/0.45),rgb(0_0_0/0.16)_50%,transparent_85%)]",
    // The picker's dark screen: brightest behind the pick in the middle,
    // dark at the edges like a lit room.
    screen: "[mask-image:radial-gradient(ellipse_70%_90%_at_50%_50%,rgb(0_0_0/0.6),rgb(0_0_0/0.2)_70%,transparent)]",
};

/** How long a picture takes to fade in, and so to count as shown; slower
 *  for art that changes by itself, so the change is felt more than seen. */
const FADE_MS = 500;
const SLOW_FADE_MS = 1800;

/** One picture, hidden until it has loaded and then faded in, so a slow
 *  one never shows half drawn or pops in late. */
const Layer = ({
    url,
    ms,
    row,
    onShown,
}: {
    url: string;
    ms: number;
    /** A row in a list, which can run to hundreds: a smaller picture, and
     *  only once it's near the screen. */
    row: boolean;
    onShown?: () => void;
}) => {
    const [loaded, setLoaded] = useState(false);
    const img = useRef<HTMLImageElement>(null);
    // One already in the cache can finish before React is listening.
    useEffect(() => {
        if (img.current?.complete) setLoaded(true);
    }, []);
    // Timed rather than on transitionend, which never fires with reduced
    // motion.
    useEffect(() => {
        if (!loaded || !onShown) return;
        const done = setTimeout(onShown, ms);
        return () => clearTimeout(done);
    }, [loaded, onShown, ms]);
    return (
        <img
            ref={img}
            src={igdbSized(url, row ? "screenshot_med" : "screenshot_big")}
            loading={row ? "lazy" : undefined}
            alt=""
            decoding="async"
            onLoad={() => setLoaded(true)}
            style={{ transitionDuration: `${ms}ms` }}
            className={cn(
                "absolute inset-0 size-full object-cover transition-opacity ease-out motion-reduce:transition-none",
                loaded ? "opacity-100" : "opacity-0"
            )}
        />
    );
};

/**
 * A game's own art behind a card, as Now playing has it, fading into the
 * card where the words are. A mask on the art rather than a veil over it:
 * two layers clipped to the same rounded corner each smooth its edge on
 * their own, and the art showed round the curve as a light patch.
 *
 * A new picture fades in over the last one fully shown, which stays
 * until it's covered: swapped outright, the card's own surface showed
 * between the two.
 *
 * It sits under everything else in the card, so the card needs only
 * `relative isolate overflow-hidden`, and its contents nothing at all.
 */
const ArtBackdrop = ({
    url,
    fade = "side",
    slow = false,
}: {
    url: string | null | undefined;
    fade?: keyof typeof FADES;
    /** For art that moves on by itself rather than when something's
     *  chosen. */
    slow?: boolean;
}) => {
    const ms = slow ? SLOW_FADE_MS : FADE_MS;
    const [settled, setSettled] = useState<string | null>(null);
    const settle = useCallback(() => setSettled(url ?? null), [url]);

    return url ? (
        <span
            aria-hidden
            className={cn(
                "pointer-events-none absolute inset-0 -z-10",
                FADES[fade]
            )}
        >
            {/* Keyed by picture, so the one underneath keeps its state
                as it moves down and never fades in again. */}
            {settled && settled !== url && (
                <Layer
                    key={settled}
                    url={settled}
                    ms={ms}
                    row={fade === "row"}
                />
            )}
            <Layer
                key={url}
                url={url}
                ms={ms}
                row={fade === "row"}
                onShown={settle}
            />
        </span>
    ) : null;
};

export default ArtBackdrop;
