import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { igdbSized, isIgdbImage } from "@playrates/shared";
import { setHeroTone } from "../../../lib/heroTone";
import { hasWideArt } from "../../../lib/wideArt";
import { cn } from "../../../lib/cn";
import { toneFor, type HeroGame } from "../lib/heroArt";

/** How long one picture takes to fade in over the last. */
const FADE_MS = 700;

const srcSetFor = (url: string) =>
    isIgdbImage(url)
        ? `${igdbSized(url, "720p")} 1280w, ${igdbSized(url, "1080p")} 1920w`
        : undefined;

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
            style={{ transitionDuration: `${FADE_MS}ms` }}
            className={cn(
                "absolute inset-0 size-full object-cover object-[50%_28%] transition-opacity ease-out motion-reduce:transition-none",
                // Without a wide picture, the cover's colours rather than a
                // corner of it blown up.
                !wide && "scale-125 blur-3xl",
                loaded ? "opacity-100" : "opacity-0"
            )}
        />
    );
};

/**
 * The game's art across the top of Home, under the header, fading into the
 * page. It's thinnest behind the words, at the top and lower down, so they
 * hold whatever the picture; dark art keeps a dark ground of its own under
 * it in the light theme, and fades from that to the page below the words.
 *
 * Into the body, as PageBackdrop is, so it spans the window.
 */
const HeroArt = ({
    game,
    next,
}: {
    game: HeroGame | undefined;
    /** The one after, fetched ahead so it's there when it's wanted. */
    next?: HeroGame;
}) => {
    const tone = toneFor(game);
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
            className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] overflow-hidden lg:h-[620px]"
        >
            <div
                className={cn(
                    "dark absolute inset-0 bg-surface hero-ground transition-opacity duration-700 motion-reduce:transition-none",
                    tone === "dark" ? "opacity-100" : "opacity-0"
                )}
            />
            <div className="absolute inset-0 overflow-hidden hero-art">
                {settled && settled.id !== game?.id && (
                    <Picture key={settled.id} game={settled} />
                )}
                {game && <Picture key={game.id} game={game} onShown={settle} />}
            </div>
        </div>,
        document.body
    );
};

export default HeroArt;
