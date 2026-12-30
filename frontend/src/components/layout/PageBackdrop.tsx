import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { igdbSized, isIgdbImage } from "@playrates/shared";
import { setHeroTone, showBackdrop } from "../../lib/heroTone";
import { cn } from "../../lib/cn";
import { pastBars, useBars } from "../../lib/pictureBars";
import BrandPattern from "../ui/BrandPattern";

/**
 * A wide picture across the top of a page, under a header with no bar: a
 * game's art on its page. By night it fades into the page, which starts part
 * way down it, over the fade, so the picture is seen without pushing the page
 * itself below the fold: see TALL_BACKDROP_OFFSET. By day the picture itself
 * thins to nothing, all but gone by the page's first line: any longer, dark
 * art under dark words read as smoke.
 *
 * Into the body, so it spans the window rather than the page column.
 */

const BackdropArt = ({ children }: { children: ReactNode }) => {
    useEffect(() => {
        // Dark whatever the picture, so the header over it is in white.
        setHeroTone("dark");
        const hide = showBackdrop();
        return () => {
            setHeroTone("page");
            hide();
        };
    }, []);
    return (
        <div
            aria-hidden
            className={cn(
                "pointer-events-none absolute inset-x-0 top-0 -z-10 overflow-hidden",
                "h-52 [mask-image:linear-gradient(to_bottom,black_38%,rgb(0_0_0/0.93)_46%,rgb(0_0_0/0.75)_56%,rgb(0_0_0/0.5)_66%,rgb(0_0_0/0.25)_76%,rgb(0_0_0/0.09)_86%,rgb(0_0_0/0.02)_94%,transparent)] sm:h-68 lg:h-74 dark:h-[300px] dark:sm:h-[420px] dark:lg:h-[500px]",
                // Eased rather than straight: clear above the page, then a
                // long tail that fades rather than ends, light text holding
                // against the dimmed art. Thin at the very top, where the
                // header's links stand straight on it.
                "dark:[mask-image:linear-gradient(to_bottom,rgb(0_0_0/0.3)_0,rgb(0_0_0/0.42)_3.5rem,black_7.5rem,black_32%,rgb(0_0_0/0.78)_44%,rgb(0_0_0/0.55)_56%,rgb(0_0_0/0.35)_68%,rgb(0_0_0/0.18)_80%,rgb(0_0_0/0.07)_90%,transparent)]"
            )}
        >
            {children}
            {/* The header's links are white over it by day. */}
            <span className="absolute inset-x-0 top-0 h-32 bg-linear-to-b from-(--ink-900)/65 via-(--ink-900)/40 to-transparent dark:hidden" />
            {/* Dims it enough for the title over it, and fades the sides so a
            wide window has no hard edge where the picture stops. Not on a
            phone: there the two sides met in the middle and, with the wash,
            all but hid the picture. */}
            <span className="absolute inset-0 hidden bg-surface/25 dark:block" />
            <span className="absolute inset-0 hidden bg-linear-to-r from-surface/60 via-transparent to-surface/60 dark:sm:block" />
        </div>
    );
};

const PageBackdrop = ({ url }: { url: string | null }) => {
    const bars = useBars(url);
    if (!url) return null;
    return createPortal(
        <BackdropArt>
            <img
                src={url}
                // A phone needs nothing like the 1080p the wide screen does.
                srcSet={
                    isIgdbImage(url)
                        ? `${igdbSized(url, "720p")} 1280w, ${igdbSized(url, "1080p")} 1920w`
                        : undefined
                }
                sizes="100vw"
                alt=""
                decoding="async"
                draggable={false}
                style={{ objectPosition: "center 30%", ...pastBars(bars, 30) }}
                className="size-full object-cover"
            />
        </BackdropArt>,
        document.body
    );
};

/** The brand's pattern where a game's art would be, for a page about
 *  PlayRates itself. */
export const BrandBackdrop = () =>
    createPortal(
        <BackdropArt>
            <BrandPattern lit="top" />
        </BackdropArt>,
        document.body
    );

/** Room above a page for its backdrop to be seen before the page starts. */
export const TALL_BACKDROP_OFFSET = "pt-16 sm:pt-28 lg:pt-32";

export default PageBackdrop;
