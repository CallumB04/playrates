import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { igdbSized, isIgdbImage } from "@playrates/shared";
import { setHeroTone, showBackdrop } from "../../lib/heroTone";
import { cn } from "../../lib/cn";
import BrandPattern from "../ui/BrandPattern";

/**
 * A wide picture across the top of a page, under a header with no bar: a
 * game's art on its page. By night it fades into the page, which starts part
 * way down it, over the fade, so the picture is seen without pushing the page
 * itself below the fold: see TALL_BACKDROP_OFFSET. By day that fade read as
 * smoke, so it ends flat just above where the page starts.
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
                "pointer-events-none absolute inset-x-0 top-0 -z-10 overflow-hidden bg-(--ink-900) dark:bg-transparent",
                // Short of the page's first line by the gap above it.
                "h-37 sm:h-49 lg:h-53 dark:h-[300px] dark:sm:h-[420px] dark:lg:h-[500px]",
                // Eased rather than straight: clear above the page, then a
                // long tail that fades rather than ends, light text holding
                // against the dimmed art. Thin at the very top, where the
                // header's links stand straight on it.
                "dark:[mask-image:linear-gradient(to_bottom,rgb(0_0_0/0.3)_0,rgb(0_0_0/0.42)_3.5rem,black_7.5rem,black_32%,rgb(0_0_0/0.78)_44%,rgb(0_0_0/0.55)_56%,rgb(0_0_0/0.35)_68%,rgb(0_0_0/0.18)_80%,rgb(0_0_0/0.07)_90%,transparent)]"
            )}
        >
            <div className="absolute inset-0 [mask-image:linear-gradient(to_bottom,rgb(0_0_0/0.5)_3.5rem,rgb(0_0_0/0.85)_6rem)] dark:[mask-image:none]">
                {children}
            </div>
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
                style={{ objectPosition: "center 30%" }}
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
