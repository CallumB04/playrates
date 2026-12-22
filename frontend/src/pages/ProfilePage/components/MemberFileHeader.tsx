import type { Profile, UserStats } from "@playrates/shared";
import type { ReactNode } from "react";
import ProfilePicture from "../../../components/ProfilePicture";
import PresenceDot from "../../../components/ui/PresenceDot";
import UserStatus from "../../../components/UserStatus";
import RatingBadge from "../../../components/ui/RatingBadge";
import { figureClass } from "../../../components/ui/figureClass";
import { formatHours } from "../../../lib/format";
import AvatarFrame from "../../../components/progress/AvatarFrame";
import NameText from "../../../components/progress/NameText";
import { cn } from "../../../lib/cn";

interface MemberFileHeaderProps {
    profile: Profile;
    /** Their figures, once this viewer may see them and they have loaded. */
    stats?: UserStats;
    /** When the viewer and this member became friends, if they are. */
    friendsSince?: string;
    /** A friend request from them, waiting on the viewer's answer. */
    request?: ReactNode;
    /** The friend button, or the owner's controls. */
    action: ReactNode;
    /** Set only on your own profile: makes the picture open the editor. */
    onEditPicture?: () => void;
}

/** The top of a profile: who they are, and what you can do about it. */
const MemberFileHeader = ({
    profile,
    stats,
    friendsSince,
    request,
    action,
    onEditPicture,
}: MemberFileHeaderProps) => (
    /* No card: it sits on the page, or on the picture a profile chose, as a
       game's title sits on its art. */
    <section className="relative">
        {/* The name beside the picture, and the buttons under both until
            there is room beside the name for them; then they sit at the
            foot of it, by what they act on. */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-4 sm:gap-x-5 lg:flex-nowrap lg:items-end lg:gap-6">
            <span className="relative inline-block shrink-0">
                <AvatarFrame frame={profile.frame} size="xl">
                    {/* The ring parts the picture from the backdrop; a
                        frame does that itself, and the ring would cover it. */}
                    <span
                        className={cn(
                            "relative inline-block rounded-full",
                            !profile.frame && "ring-4 ring-surface"
                        )}
                    >
                        <ProfilePicture
                            variant="profileHeader"
                            file={profile.avatarUrl ?? ""}
                            username={profile.username}
                            link={false}
                            accent={profile.accent}
                            action={
                                onEditPicture && {
                                    label: "Change your profile picture",
                                    onClick: onEditPicture,
                                }
                            }
                        />
                        <PresenceDot online={profile.online} size="lg" />
                    </span>
                </AvatarFrame>
            </span>

            {/* A soft halo in the page's own colour: beside the picture,
                the name sits higher up a profile's background art. */}
            <div className="min-w-0 flex-1 [text-shadow:0_0_14px_var(--surface)] on-backdrop">
                <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
                    <h1 className="font-display text-title break-words text-content">
                        <NameText
                            font={profile.nameFont}
                            colour={profile.nameColour}
                        >
                            {profile.username}
                        </NameText>
                    </h1>
                    <UserStatus online={profile.online} />
                    {/* Here, not under the friend button, where it moved
                        the buttons each time the friendship changed. */}
                    {friendsSince && (
                        <span className="text-label text-content-muted">
                            Friends since {new Date(friendsSince).getFullYear()}
                        </span>
                    )}
                </div>

                {stats && (
                    <p className="mt-3 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-label text-content-muted">
                        <span className="flex items-baseline gap-1.5">
                            <span className={figureClass("row")}>
                                {formatHours(stats.hoursPlayed)}
                            </span>
                            played
                        </span>
                        {/* Nothing rated yet is no average, not "-/10". */}
                        {stats.averageRating !== null && (
                            <span className="flex items-baseline gap-1.5">
                                <RatingBadge
                                    value={stats.averageRating}
                                    size="row"
                                    average
                                />
                                average rating
                            </span>
                        )}
                    </p>
                )}
            </div>

            <div className="flex w-full gap-2 lg:w-auto lg:shrink-0">
                {action}
            </div>
        </div>

        {request}
    </section>
);

export default MemberFileHeader;
