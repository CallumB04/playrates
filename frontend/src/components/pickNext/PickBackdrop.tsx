import { useState } from "react";
import { igdbSized, type PickCandidate } from "@playrates/shared";
import { usePrefersReducedMotion } from "../../hooks/usePrefersReducedMotion";
import { cn } from "../../lib/cn";
import { hasWideArt } from "../../lib/wideArt";

interface Layer {
    id: number;
    key: string;
    src: string;
    wide: boolean;
    soft: boolean;
    loaded: boolean;
}

const layerOf = (game: PickCandidate["game"], soft: boolean) => {
    const wide = hasWideArt(game);
    const url = wide ? game.artworkUrl : game.coverUrl;
    if (!url) return null;
    return {
        key: `${game.id}:${soft}`,
        // Blurred, a small one is as good.
        src: igdbSized(
            url,
            !wide ? "cover_big" : soft ? "screenshot_med" : "1080p"
        ),
        wide,
        soft,
        loaded: false,
    };
};

/**
 * A game's art behind the picker: soft and dim while it's still picking,
 * sharp once it has. Each comes in over the one before, once it has loaded,
 * so there's never a bare ground between two.
 */
const PickBackdrop = ({
    game,
    soft,
}: {
    game: PickCandidate["game"];
    soft: boolean;
}) => {
    const still = usePrefersReducedMotion();
    const next = layerOf(game, soft);
    const [layers, setLayers] = useState<Layer[]>(
        next ? [{ ...next, id: 0 }] : []
    );
    const top = layers.at(-1);
    if (next && top?.key !== next.key) {
        // One that never loaded has nothing to show underneath.
        setLayers([
            ...layers.filter((l) => l.loaded),
            { ...next, id: (top?.id ?? 0) + 1 },
        ]);
    }

    const covered = (id: number) =>
        setLayers((all) => all.filter((l) => l.id >= id));
    const loaded = (id: number) => {
        setLayers((all) =>
            all.map((l) => (l.id === id ? { ...l, loaded: true } : l))
        );
        if (still) covered(id);
    };

    return (
        <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
        >
            {layers.map((layer) => (
                <img
                    key={layer.id}
                    src={layer.src}
                    alt=""
                    onLoad={() => loaded(layer.id)}
                    onAnimationEnd={() => covered(layer.id)}
                    className={cn(
                        "absolute inset-0 size-full object-cover",
                        !layer.loaded
                            ? "opacity-0"
                            : layer.soft
                              ? "animate-pick-dim"
                              : "animate-pick-flood",
                        layer.soft && "scale-110 blur-xl",
                        // No wide picture: the cover's colours, not a corner
                        // of it blown up.
                        !layer.wide && "scale-125 blur-3xl"
                    )}
                />
            ))}
            <span className="absolute inset-0 bg-(--ink-950)/40" />
            <span className="absolute inset-0 bg-linear-to-t from-(--ink-950) via-(--ink-950)/40 to-(--ink-950)/30" />
        </div>
    );
};

export default PickBackdrop;
