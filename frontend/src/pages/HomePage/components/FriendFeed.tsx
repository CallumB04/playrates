import { Link } from "react-router-dom";
import { EmptyNote } from "../../../components/ui/EmptyPlate";
import { InviteButton } from "../../../components/progress/Invite";
import type { FriendActivity } from "@playrates/shared";
import ProfilePicture from "../../../components/ProfilePicture";
import { TextSkeleton } from "../../../components/ui/Skeleton";
import GameCover from "../../../components/game/GameCover";
import {
    STATUS_PRESENTATION,
    displayStatusFor,
    isDisplayStatus,
    type GameStatus,
    type PlayedStatus,
} from "../../../constants/gameStatus";
import RatingBadge from "../../../components/ui/RatingBadge";
import { relativeTime } from "../../../lib/format";
import { cn } from "../../../lib/cn";
import ArtBackdrop from "../../../components/game/ArtBackdrop";
import { usePlayedOn } from "../../../components/gamelog/usePlayedOn";

/** What the actor did, as a sentence rather than a status word. */
const VERB: Record<string, string> = {
    played: "logged",
    playing: "started",
    backlog: "added to their backlog",
    wishlist: "wishlisted",
    finished: "finished",
    mastered: "mastered",
    shelved: "shelved",
    retired: "gave up on",
};

const Row = ({ item }: { item: FriendActivity }) => {
    const display = displayStatusFor(
        item.status as GameStatus,
        item.playedStatus as PlayedStatus | null
    );
    const presentation = isDisplayStatus(display)
        ? STATUS_PRESENTATION[display]
        : null;
    const Icon = presentation?.mark;
    const playedOn = usePlayedOn()({
        system: item.system,
        platform: null,
    }).name;

    return (
        <Link
            to={`/game/${item.game.id}`}
            className="relative isolate flex items-center gap-3 overflow-hidden rounded-md px-2 py-2 lift hover:bg-surface-hover"
        >
            {/* The game's art at the row's far end, behind the rating. */}
            <ArtBackdrop url={item.game.artworkUrl} fade="row" />
            <GameCover
                sizes="36px"
                coverUrl={item.game.coverUrl}
                title={item.game.title}
                className="aspect-3/4 w-9 shrink-0 overflow-hidden rounded-xs shadow-cover"
            />

            <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-body-sm text-content-secondary">
                    <ProfilePicture
                        variant="feed"
                        file={item.actor.avatarUrl ?? ""}
                        accent={item.actor.accent}
                        username={item.actor.username}
                        link={false}
                    />
                    {/* Two lines on a phone rather than a name and half a
                        title. */}
                    <span className="line-clamp-2 min-w-0 sm:line-clamp-1">
                        <span className="font-medium text-content">
                            {item.actor.username}
                        </span>{" "}
                        {VERB[display] ?? "logged"}{" "}
                        <span className="font-medium text-content">
                            {item.game.title}
                        </span>
                    </span>
                </span>
                <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 pl-[calc(1.75rem+0.375rem)] text-label-sm whitespace-nowrap text-content-muted sm:pl-[calc(2.25rem+0.375rem)]">
                    {Icon && presentation && (
                        <span
                            className={cn(
                                "inline-flex items-center gap-1",
                                presentation.markTone
                            )}
                        >
                            <Icon size={11} aria-hidden />
                            {presentation.label}
                        </span>
                    )}
                    {playedOn && <span>on {playedOn}</span>}
                    {item.hoursPlayed !== null && (
                        <span className="font-mono">{item.hoursPlayed}h</span>
                    )}
                    <span>{relativeTime(item.at)}</span>
                </span>
            </span>

            {item.rating !== null && <RatingBadge value={item.rating} />}
        </Link>
    );
};

/** A list of sentences rather than a grid of covers, so it reads as people
 *  rather than as more library. */
const FriendFeed = ({
    items,
    isLoading,
    username,
}: {
    items: FriendActivity[];
    isLoading: boolean;
    /** Friends live on your profile now, not on a page of their own. */
    username: string;
}) => (
    <section>
        <header className="mb-3 flex items-baseline justify-between gap-4">
            <h2 className="font-display text-section text-content">
                Friend activity
            </h2>
            <span className="flex items-center gap-5">
                {items.length > 0 && <InviteButton>Invite</InviteButton>}
                <Link
                    to={`/user/${username}`}
                    className="text-label text-content-muted lift hover:text-brand-text"
                >
                    All friends
                </Link>
            </span>
        </header>

        <div className={cn("flex flex-col gap-0.5", !isLoading && "stagger")}>
            {isLoading ? (
                <TextSkeleton lines={4} />
            ) : items.length === 0 ? (
                <>
                    <EmptyNote>
                        No activity yet. Logs from your friends appear here.
                    </EmptyNote>
                    <InviteButton className="mt-1 self-start" />
                </>
            ) : (
                items.map((item) => <Row key={item.logId} item={item} />)
            )}
        </div>
    </section>
);

export default FriendFeed;
