import { igdbSized } from "@playrates/shared";
import { fillWall } from "../lib/slides";

/** Enough rows of the widest grid to pass every edge once it's tilted. */
const TILES = 63;

/**
 * The year's own covers, tiled behind a slide and set back so the words in
 * front stay readable: the member's games, not a wash of colour, are what
 * the story stands on.
 */
const CoverWall = ({ covers }: { covers: string[] }) => {
    const tiles = fillWall(covers, TILES);
    if (tiles.length === 0) return null;
    return (
        <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-20 overflow-hidden"
        >
            <div className="absolute -inset-[20%] grid -rotate-[8deg] grid-cols-4 content-start gap-3 opacity-25 sm:grid-cols-6 sm:gap-4 lg:grid-cols-9 dark:opacity-30">
                {tiles.map((url, i) => (
                    <img
                        // A cover can repeat, so its place is its key.
                        key={i}
                        src={igdbSized(url, "cover_big")}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="aspect-3/4 w-full rounded-sm bg-surface-sunken object-cover"
                    />
                ))}
            </div>
            {/* Flat, not a gradient: the wall steps back evenly. */}
            <div className="absolute inset-0 bg-surface/70" />
        </div>
    );
};

export default CoverWall;
