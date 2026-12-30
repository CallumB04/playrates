import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import ArtBackdrop from "../../../components/game/ArtBackdrop";
import { buttonClass } from "../../../components/ui/buttonClass";
import { cardClass } from "../../../components/ui/cardClass";
import { useCycle } from "../../../hooks/useCycle";
import { gaming25Path } from "../../../lib/profilePaths";

/* Popular games most people would have a place for, chosen by hand and kept
   here so nothing's asked for: each is fine for a 13-year-old, and has
   something to see at the right, clear of the words. */
const ARTS = [
    "ar3p2e", // Breath of the Wild
    "vfmpwxgrk6lubydwm4it", // Marvel's Spider-Man
    "hj3spi7odlvp4pfvnwtv", // Super Mario Odyssey
    "sc8d32", // Minecraft
    "ar1cwx", // Horizon
    "rhxs1x9w5hf5kde2osf5", // Stardew Valley
].map(
    (id) =>
        `https://images.igdb.com/igdb/image/upload/t_screenshot_big/${id}.jpg`
);

/** One's own Gaming 25, not begun: one game's art after another, as it'll
 *  be. */
const Gaming25Prompt = ({
    username,
    main = true,
}: {
    username: string;
    /** False beside another call to action: a page has one main one. */
    main?: boolean;
}) => {
    const at = useCycle(ARTS.length, 6000);
    return (
        <Link
            to={gaming25Path(username)}
            aria-label="Make your Gaming 25"
            // No heading of its own, so the room left for one is taken back.
            className={cardClass(
                "dark group relative isolate flex min-h-28 flex-col justify-between gap-4 overflow-hidden px-5 py-4 text-content lift hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:flex-row sm:items-center lg:-mt-7",
                { padding: "none" }
            )}
        >
            <ArtBackdrop url={ARTS[at]} fade="poster" slow />
            <span className="min-w-0">
                <span className="block font-display text-title">Gaming 25</span>
                <span className="mt-1.5 block text-body-sm font-medium text-balance">
                    Pick a game for each of 25 categories
                </span>
            </span>
            <span
                className={buttonClass(
                    main ? "primary" : "secondary",
                    "pointer-events-none w-full shrink-0 sm:w-auto"
                )}
            >
                Make yours
                <ChevronRight size={17} aria-hidden className="-mr-1" />
            </span>
        </Link>
    );
};

export default Gaming25Prompt;
