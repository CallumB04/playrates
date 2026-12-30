import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { igdbSized, isIgdbImage } from "@playrates/shared";
import { setHeroTone } from "../../../lib/heroTone";
import { pastBars, useBars } from "../../../lib/pictureBars";
import { hasWideArt } from "../../../lib/wideArt";
import { cn } from "../../../lib/cn";
import { toneFor, type HeroGame } from "../lib/heroArt";

/** How long one picture takes to fade in over the last. */
const FADE_MS = 700;

const srcSetFor = (url: string) =>
    isIgdbImage(url)
        ? `${igdbSized(url, "720p")} 1280w, ${igdbSized(url, "1080p")} 1920w`
        : undefined;

/** By its picture as well as its game: a profile can move from one of a
 *  game's pictures to another. */
const keyOf = (game: HeroGame) => `${game.id} ${game.artworkUrl}`;

/** A picture that fades in once it has loaded, so none shows half drawn. */
const Picture = ({
    game,
    onShown,
}: {
    game: HeroGame;
    onShown?: () => void;
}) => {
    const [loaded, setLoaded] = useState(false);
    const img = useRef<HTMLImageElement>(null);
    // One already in the cache can finish before React is listening.
    useEffect(() => {
        if (img.current?.complete) setLoaded(true);
    }, []);
    useEffect(() => {
        if (!loaded || !onShown) return;
        const done = setTimeout(onShown, FADE_MS);
        return () => clearTimeout(done);
    }, [loaded, onShown]);

    const wide = hasWideArt(game);
    const url = wide ? game.artworkUrl : game.coverUrl;
    const bars = useBars(wide ? url : null);
    if (!url) return null;
    return (
        <img
            ref={img}
            src={wide ? url : igdbSized(url, "cover_big")}
            srcSet={wide ? srcSetFor(url) : undefined}
            sizes="100vw"
            alt=""
            fetchPriority="high"
            decoding="async"
            draggable={false}
            onLoad={() => setLoaded(true)}
            style={{
                transitionDuration: `${FADE_MS}ms`,
                objectPosition:
                    wide && game.position !== undefined
                        ? `50% ${game.position}%`
                        : undefined,
                ...pastBars(bars, game.position ?? 28),
            }}
            className={cn(
                "absolute inset-0 size-full object-cover object-[50%_28%] transition-opacity ease-out motion-reduce:transition-none",
                // Without a wide picture, the cover's colours rather than a
                // corner of it blown up.
                !wide && "scale-125 blur-3xl",
                wide && game.soft && "scale-105 blur-md",
                loaded ? "opacity-100" : "opacity-0"
            )}
        />
    );
};

/**
 * The game's art across the top of Home, under the header, fading into the
 * page. It's thinnest behind the words, at the top and lower down, so they
 * hold whatever the picture. In the light theme dark art keeps a dark ground
 * of its own, and the two fade out together.
 *
 * Into the body, as PageBackdrop is, so it spans the window.
 */
const HeroArt = ({
    game,
    next,
    waiting = false,
    gentle = false,
    titled = false,
    className = "h-[520px] lg:h-[620px]",
}: {
    game: HeroGame | undefined;
    /** The one after, fetched ahead so it's there when it's wanted. */
    next?: HeroGame;
    /** Which game isn't known yet: the dark its picture will stand on. */
    waiting?: boolean;
    /** Where its pictures are often out of focus. */
    gentle?: boolean;
    /** The page's title stands at the top of it, where it's strongest. */
    titled?: boolean;
    /** How far down it goes: to what's below the words, which stands on the
     *  page. Its last fifth is the fade. */
    className?: string;
}) => {
    const tone = waiting ? "dark" : toneFor(game);
    useEffect(() => {
        setHeroTone(tone);
    }, [tone]);
    useEffect(() => () => setHeroTone("page"), []);

    // The last one fully shown stays under a new one until it's covered.
    const [settled, setSettled] = useState<HeroGame>();
    const settle = useCallback(() => {
        setSettled(game);
        if (!next?.artworkUrl) return;
        const ahead = new Image();
        ahead.sizes = "100vw";
        ahead.srcset = srcSetFor(next.artworkUrl) ?? "";
        ahead.src = next.artworkUrl;
    }, [game, next]);

    return createPortal(
        <div
            aria-hidden
            className={cn(
                "pointer-events-none absolute inset-x-0 top-0 -z-10 overflow-hidden",
                tone === "dark" && "hero-day",
                className
            )}
        >
            <div
                className={cn(
                    "dark absolute inset-0 bg-surface hero-ground transition-opacity duration-700 motion-reduce:transition-none",
                    tone === "dark" ? "opacity-100" : "opacity-0"
                )}
            />
            <div
                className={cn(
                    "absolute inset-0 overflow-hidden",
                    gentle ? "hero-art-soft" : "hero-art"
                )}
            >
                {settled && keyOf(settled) !== (game && keyOf(game)) && (
                    <Picture key={keyOf(settled)} game={settled} />
                )}
                {game && (
                    <Picture key={keyOf(game)} game={game} onShown={settle} />
                )}
            </div>
            {titled && (
                <div
                    className={cn(
                        "absolute inset-x-0 top-0 h-56 bg-linear-to-b from-surface/80 via-surface/50 to-transparent",
                        tone === "dark" && "dark"
                    )}
                />
            )}
        </div>,
        document.body
    );
};

export default HeroArt;
