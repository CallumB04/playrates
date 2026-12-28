import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { wrappedPath, type Profile, type Wrapped } from "@playrates/shared";
import { useWrappedPicture } from "../../../hooks/useWrappedPicture";
import { useAuth } from "../../../contexts/AuthContext";
import { useNotify } from "../../../contexts/NotificationContext";
import { useShareWrapped } from "../../../hooks/queries/useWrapped";
import Button from "../../../components/ui/Button";
import ShareSheet from "../../../components/share/ShareSheet";
import { cn } from "../../../lib/cn";
import {
    artFor,
    slidesFor,
    stepTo,
    swipeStep,
    tapStep,
    wallFor,
} from "../lib/slides";
import Slide from "./WrappedSlides";
import WrappedEnd from "./WrappedEnd";
import Stage from "./Stage";

interface WrappedStoryProps {
    wrapped: Wrapped;
    profile: Profile | undefined;
    isOwner: boolean;
}

/** A side arrow: round, on the screen’s edge, from sm up; on a phone,
 *  where a tap turns the page, still there for a screen reader. */
const SIDE =
    "fixed top-1/2 z-10 grid size-12 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-subtle bg-surface-raised/80 text-content-secondary shadow-plate backdrop-blur-sm transition-colors hover:border-strong hover:text-content focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand max-sm:sr-only";

/** Keys a focused control answers itself: Space presses a button. */
const CONTROLS = 'a, button, input, textarea, select, [role="dialog"]';

/**
 * The year as story slides, one thing each. It never moves on by itself
 * (WCAG 2.2.2): a tap on the right or left, a swipe, the arrow keys, Space
 * or the arrows at the screen's sides turn the page. Each new slide is read out
 * through the live region it lands in, focus staying where it was.
 */
const WrappedStory = ({ wrapped, profile, isOwner }: WrappedStoryProps) => {
    const { user } = useAuth();
    const notify = useNotify();
    const slides = useMemo(() => slidesFor(wrapped), [wrapped]);
    const [at, setAt] = useState(0);
    const [sharing, setSharing] = useState(false);
    const go = useCallback(
        (step: number) => setAt((now) => stepTo(now, step, slides.length)),
        [slides.length]
    );

    useEffect(() => {
        if (sharing) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.altKey || event.ctrlKey || event.metaKey) return;
            const target = event.target as Element | null;
            if (target?.closest?.('[role="dialog"]')) return;
            if (event.key === "ArrowRight") go(1);
            else if (event.key === "ArrowLeft") go(-1);
            else if (event.key === " " && !target?.closest?.(CONTROLS)) go(1);
            else return;
            event.preventDefault();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [go, sharing]);

    const isPublic = profile?.profileVisibility === "everyone";
    const picture = useWrappedPicture(
        wrapped,
        isPublic,
        isOwner || !!user?.isAdmin
    );
    const share = useShareWrapped(wrapped.username, wrapped.year);
    const setShared = (shared: boolean) =>
        share.mutate(shared, {
            onError: () => notify("That didn’t save. Try again?", "error"),
        });

    const pressed = useRef<{ x: number; y: number } | null>(null);
    const swiped = useRef(false);

    const kind = slides[at];
    const last = at === slides.length - 1;
    const url = `${window.location.origin}${wrappedPath(wrapped.username, wrapped.year)}${
        user ? `?ref=${encodeURIComponent(user.username)}` : ""
    }`;

    return (
        <Stage
            username={wrapped.username}
            year={wrapped.year}
            isOwner={isOwner}
            avatarUrl={profile?.avatarUrl}
            accent={profile?.accent}
            art={artFor(kind, wrapped)}
            wall={wallFor(kind, wrapped)}
            fits={last}
            progress={
                // Story-style, across the top where a story keeps it; the
                // slide's number is read out with the slide.
                <ol aria-hidden className="mt-3 flex gap-1.5">
                    {slides.map((slide, i) => (
                        <li
                            key={slide}
                            className="h-1 flex-1 overflow-hidden rounded-xs bg-content/15"
                        >
                            <span
                                className={cn(
                                    "block h-full origin-left bg-content transition-transform duration-500 ease-out motion-reduce:transition-none",
                                    i <= at ? "scale-x-100" : "scale-x-0"
                                )}
                            />
                        </li>
                    ))}
                </ol>
            }
            sides={
                // At the screen's sides, halfway down, where a mouse finds
                // them; a phone taps either half of the slide or swipes.
                <nav aria-label="Slides">
                    {at > 0 && (
                        <button
                            type="button"
                            aria-label="Previous slide"
                            onClick={() => go(-1)}
                            className={cn(SIDE, "left-4 lg:left-8")}
                        >
                            <ChevronLeft size={24} aria-hidden />
                        </button>
                    )}
                    {!last && (
                        <button
                            type="button"
                            aria-label="Next slide"
                            onClick={() => go(1)}
                            className={cn(SIDE, "right-4 lg:right-8")}
                        >
                            <ChevronRight size={24} aria-hidden />
                        </button>
                    )}
                </nav>
            }
        >
            {/* The whole page turns on a tap, as a story does; links and
                buttons on the last slide keep their own clicks. */}
            <div
                aria-live="polite"
                className={cn(
                    "flex flex-1 touch-pan-y flex-col justify-center select-none sm:py-12",
                    last
                        ? "max-sm:min-h-0 max-sm:pt-5 max-sm:pb-1"
                        : "max-sm:py-8"
                )}
                onPointerDown={(event) => {
                    pressed.current = { x: event.clientX, y: event.clientY };
                }}
                onPointerUp={(event) => {
                    const from = pressed.current;
                    pressed.current = null;
                    if (!from) return;
                    const step = swipeStep(
                        event.clientX - from.x,
                        event.clientY - from.y
                    );
                    if (step === 0) return;
                    swiped.current = true;
                    go(step);
                }}
                onClick={(event) => {
                    if (swiped.current) {
                        swiped.current = false;
                        return;
                    }
                    if ((event.target as Element).closest(CONTROLS)) return;
                    const box = event.currentTarget.getBoundingClientRect();
                    go(tapStep(event.clientX, box.left, box.width));
                }}
            >
                <section
                    key={kind}
                    aria-roledescription="slide"
                    aria-label={`${at + 1} of ${slides.length}`}
                    className={cn(
                        "animate-slide-in",
                        last && "max-sm:min-h-0 max-sm:flex-1"
                    )}
                >
                    <p className="sr-only">
                        {at + 1} of {slides.length}
                    </p>
                    {kind === "end" ? (
                        <WrappedEnd
                            wrapped={wrapped}
                            avatarUrl={profile?.avatarUrl}
                            isOwner={isOwner}
                            onShare={() => setSharing(true)}
                            onShared={setShared}
                        />
                    ) : (
                        <Slide
                            kind={kind}
                            wrapped={wrapped}
                            isOwner={isOwner}
                            onBegin={() => go(1)}
                        />
                    )}
                </section>
            </div>

            {sharing && (
                <ShareSheet
                    title={`Share ${isOwner ? "your" : `${wrapped.username}’s`} PlayRates Wrapped`}
                    url={url}
                    text={
                        isOwner
                            ? `Here’s my PlayRates Wrapped ${wrapped.year}`
                            : `${wrapped.username}’s PlayRates Wrapped ${wrapped.year}`
                    }
                    imageUrl={picture.url}
                    picture={picture.blob}
                    aspect="aspect-9/16"
                    fileName={`${wrapped.username}-wrapped-${wrapped.year}.png`}
                    noImage={
                        isPublic
                            ? undefined
                            : "Only public profiles get a picture."
                    }
                    instead={
                        // Only its owner is ever told it's off.
                        wrapped.shared === false && (
                            <div className="flex flex-col items-start gap-3 rounded-md bg-surface-sunken p-4">
                                <p className="text-body-sm text-content-secondary">
                                    Only you can see your Wrapped, so a link to
                                    it won’t open for anyone else yet.
                                </p>
                                <Button
                                    variant="secondary"
                                    onClick={() => setShared(true)}
                                >
                                    Let others see it
                                </Button>
                            </div>
                        )
                    }
                    onClose={() => setSharing(false)}
                />
            )}
        </Stage>
    );
};

export default WrappedStory;
