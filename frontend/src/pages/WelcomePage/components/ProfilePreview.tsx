import type { ReactNode } from "react";
import { igdbSized } from "@playrates/shared";
import GameCover from "../../../components/game/GameCover";
import ProfilePicture from "../../../components/ProfilePicture";
import { cardClass } from "../../../components/ui/cardClass";
import RatingBadge from "../../../components/ui/RatingBadge";
import { cn } from "../../../lib/cn";
import { useJourney, type PickedGame } from "../lib/journeyContext";
import { useProfileShelf } from "../lib/useWelcomeLook";

export const Avatar = ({
    file,
    children,
}: {
    /** The one they've just chosen, before it's saved. */
    file?: string | null;
    children?: ReactNode;
}) => {
    const { user } = useJourney();
    return (
        <span className="relative inline-block shrink-0 rounded-full ring-4 ring-surface">
            <span className="block *:size-24! *:text-4xl! lg:*:size-32! lg:*:text-5xl!">
                <ProfilePicture
                    variant="review"
                    file={file ?? user.avatarUrl ?? ""}
                    username={user.username}
                    accent={user.accent}
                    link={false}
                />
            </span>
            {children}
        </span>
    );
};

export const ShelfRow = ({
    games,
    className,
}: {
    games: PickedGame[];
    className?: string;
}) => (
    <ul className={cn("grid grid-cols-4 gap-3 lg:gap-4", className)}>
        {games.map(({ game, rating }) => (
            <li key={game.id} className="flex flex-col items-center gap-1.5">
                <GameCover
                    coverUrl={game.coverUrl}
                    title={game.title}
                    priority
                    sizes="160px"
                    className="aspect-3/4 w-full rounded-sm shadow-cover lg:rounded-md"
                />
                {rating !== null && <RatingBadge value={rating} />}
            </li>
        ))}
    </ul>
);

/** Their background, dimmed and fading into the page as a profile's does. */
export const Ground = ({ url }: { url: string | null }) => (
    <div className="relative size-full bg-brand [mask-image:linear-gradient(to_bottom,black_35%,rgb(0_0_0/0.7)_58%,rgb(0_0_0/0.35)_78%,rgb(0_0_0/0.1)_93%,transparent)]">
        {url && (
            <img
                key={url}
                src={igdbSized(url, "1080p")}
                alt=""
                className="wlc-ground size-full object-cover"
            />
        )}
        <span className="absolute inset-0 bg-surface/10 dark:bg-surface/25" />
    </div>
);

/** Their profile as it'll be, beside the choices that make it. */
const ProfilePreview = ({
    background,
    avatar,
}: {
    background: string | null;
    avatar?: string | null;
}) => {
    const { user } = useJourney();
    const { title, games } = useProfileShelf();
    return (
        <div
            aria-hidden
            className="hidden h-full place-items-center overflow-hidden pr-10 pb-10 lg:grid"
        >
            <div
                className={cardClass("w-full max-w-[720px] overflow-hidden", {
                    padding: "none",
                })}
            >
                <div className="aspect-[2.4] max-h-[38dvh] w-full overflow-hidden">
                    <Ground url={background} />
                </div>
                <div className="px-8 pb-8">
                    <div className="relative -mt-16 flex items-end gap-5">
                        <Avatar file={avatar} />
                        <p className="min-w-0 truncate pb-3 font-display text-title leading-tight font-semibold">
                            {user.username}
                        </p>
                    </div>
                    {games.length === 0 ? (
                        <>
                            <p className="mt-7 mb-3 text-name font-semibold">
                                Your games will go here
                            </p>
                            <ul className="grid grid-cols-4 gap-3 lg:gap-4">
                                {[0, 1, 2, 3].map((i) => (
                                    <li
                                        key={i}
                                        className="aspect-3/4 rounded-sm border border-dashed border-strong lg:rounded-md"
                                    />
                                ))}
                            </ul>
                        </>
                    ) : (
                        <>
                            <p className="mt-7 mb-3 text-name font-semibold">
                                {title}
                            </p>
                            <ShelfRow games={games} />
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ProfilePreview;
