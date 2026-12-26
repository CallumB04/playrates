import { Link } from "react-router-dom";
import { ArrowRight, Crown, Heart, Plus } from "lucide-react";
import {
    GAMING_25_CENTRE,
    GAMING_25_SIZE,
    type Gaming25Pick,
} from "@playrates/shared";
import { Skeleton } from "../ui/Skeleton";
import { cardClass } from "../ui/cardClass";
import ArtBackdrop from "../game/ArtBackdrop";
import GameCover from "../game/GameCover";
import { useGaming25 } from "../../hooks/queries/useGaming25";
import { formatCount } from "../../lib/format";
import { gaming25Path } from "../../lib/profilePaths";
import { cn } from "../../lib/cn";

interface Gaming25PreviewProps {
    username: string;
    canSee: boolean;
    isOwner: boolean;
}

const CARD = cardClass(
    "group relative isolate flex flex-col overflow-hidden lift " +
        "hover:-translate-y-px hover:border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
    { padding: "none" }
);

/* The five in the line-up: the middle one tallest and in front, the rest
   stepping down and back behind it on either side. */
const PLACES = [
    "w-[17%] -mr-[5%] opacity-60 group-hover:-translate-x-1",
    "w-[21%] -mr-[5%] z-10 opacity-85 group-hover:-translate-x-0.5",
    "w-[28%] z-20",
    "w-[21%] -ml-[5%] z-10 opacity-85 group-hover:translate-x-0.5",
    "w-[17%] -ml-[5%] opacity-60 group-hover:translate-x-1",
] as const;
const FRONT = 2;

/** Five covers in a line, the favourite game crowned in the middle; dashed
 *  outlines where there's nothing picked yet. */
const LineUp = ({ picks }: { picks: (Gaming25Pick | null)[] }) => (
    <span
        aria-hidden
        className="flex items-end justify-center px-4 pt-6 sm:px-3"
    >
        {PLACES.map((place, i) => {
            const pick = picks[i];
            const crowned = i === FRONT && pick?.category === GAMING_25_CENTRE;
            return (
                <span
                    key={place}
                    className={cn(
                        "relative shrink-0 transition-transform duration-200",
                        place
                    )}
                >
                    {pick ? (
                        <GameCover
                            coverUrl={pick.game.coverUrl}
                            title=""
                            sizes="110px"
                            className={cn(
                                "aspect-3/4 w-full overflow-hidden rounded-sm shadow-lifted",
                                crowned && "ring-2 ring-medal-gold"
                            )}
                        />
                    ) : (
                        <span className="grid aspect-3/4 w-full place-items-center rounded-sm border border-dashed border-strong bg-surface-raised text-content-muted">
                            {i === FRONT && <Plus size={22} />}
                        </span>
                    )}
                    {crowned && (
                        <span className="absolute -top-3 left-1/2 grid size-6 -translate-x-1/2 place-items-center rounded-full bg-medal-gold text-surface-raised shadow-solid">
                            <Crown size={13} strokeWidth={2.5} />
                        </span>
                    )}
                </span>
            );
        })}
    </span>
);

/** The card's name, pointing on to the grid. */
const Heading = ({ children }: { children: string }) => (
    <span className="flex min-w-0 flex-1 items-center gap-1.5 font-display text-heading text-content">
        {children}
        <ArrowRight
            size={17}
            aria-hidden
            className="shrink-0 text-brand-text transition-transform group-hover:translate-x-0.5"
        />
    </span>
);

/**
 * Someone's Gaming 25 as one small card above their About, the whole of it
 * the way into the grid. Their own, not yet begun, is an invitation; a
 * visitor sees nothing of one that hasn't been.
 */
const Gaming25Preview = ({
    username,
    canSee,
    isOwner,
}: Gaming25PreviewProps) => {
    const { data: grid, isLoading } = useGaming25(username, canSee);
    const path = gaming25Path(username);

    if (!canSee) return null;
    if (isLoading) return <Skeleton className="h-52 rounded-lg" />;
    const picks = grid?.picks ?? [];

    if (picks.length === 0) {
        if (!isOwner) return null;
        return (
            <Link to={path} className={CARD}>
                <LineUp picks={[null, null, null, null, null]} />
                <span className="flex p-4">
                    <Heading>Make your Gaming 25</Heading>
                </span>
            </Link>
        );
    }

    const favourite = picks.find((p) => p.category === GAMING_25_CENTRE);
    const others = picks.filter((p) => p !== favourite);
    const front = favourite ?? others.shift() ?? null;
    const [a = null, b = null, c = null, d = null] = others;

    return (
        <Link to={path} aria-label={`${username}’s Gaming 25`} className={CARD}>
            <ArtBackdrop url={front?.game.coverUrl} fade="down" />
            <LineUp picks={[c, a, front, b, d]} />
            <span className="flex items-center gap-3 p-4">
                <Heading>Gaming 25</Heading>
                <span className="font-mono text-body-sm text-content-secondary">
                    {picks.length}/{GAMING_25_SIZE}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-body-sm text-content-secondary">
                    <Heart
                        size={14}
                        aria-hidden
                        className="fill-love text-love"
                    />
                    {formatCount(grid?.loveCount ?? 0)}
                </span>
            </span>
        </Link>
    );
};

export default Gaming25Preview;
