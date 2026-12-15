import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { wrappedPath, type Profile, type Wrapped } from "@playrates/shared";
import { wrappedImageUrl } from "../../../api/endpoints/wrapped";
import { useAuth } from "../../../contexts/AuthContext";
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

/** Keys a focused control answers itself: Space presses a button. */
const CONTROLS = 'a, button, input, textarea, select, [role="dialog"]';

/**
 * The year as story slides, one thing each. It never moves on by itself
 * (WCAG 2.2.2): a tap on the right or left, a swipe, the arrow keys, Space
 * or the Back and Next buttons turn the page. Each new slide is read out
 * through the live region it lands in, focus staying where it was.
 */
const WrappedStory = ({ wrapped, profile, isOwner }: WrappedStoryProps) => {
    const { user } = useAuth();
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
            foot={
                // The story's progress between its two arrows, one place
                // to look; the slide's number is read out with the slide.
                <nav
                    aria-label="Slides"
                    className="flex items-center gap-3 sm:gap-5"
                >
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Previous slide"
                        aria-disabled={at === 0}
                        onClick={() => go(-1)}
                    >
                        <ChevronLeft size={22} aria-hidden />
                    </Button>
                    <ol aria-hidden className="flex flex-1 gap-1.5">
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
                    <Button
                        variant="secondary"
                        size="icon"
                        aria-label="Next slide"
                        aria-disabled={last}
                        onClick={() => go(1)}
                    >
                        <ChevronRight size={22} aria-hidden />
                    </Button>
                </nav>
            }
        >
            {/* The whole page turns on a tap, as a story does; links and
                buttons on the last slide keep their own clicks. */}
            <div
                aria-live="polite"
                className="flex flex-1 touch-pan-y flex-col justify-center py-8 select-none sm:py-12"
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
                    className="animate-slide-in"
                >
                    <p className="sr-only">
                        {at + 1} of {slides.length}
                    </p>
                    {kind === "end" ? (
                        <WrappedEnd
                            wrapped={wrapped}
                            isOwner={isOwner}
                            isPublic={profile?.profileVisibility === "everyone"}
                            onShare={() => setSharing(true)}
                        />
                    ) : (
                        <Slide
                            kind={kind}
                            wrapped={wrapped}
                            isOwner={isOwner}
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
                    imageUrl={wrappedImageUrl(wrapped, "story")}
                    fileName={`${wrapped.username}-wrapped-${wrapped.year}.png`}
                    noImage="Only public profiles get a picture."
                    onClose={() => setSharing(false)}
                />
            )}
        </Stage>
    );
};

export default WrappedStory;
