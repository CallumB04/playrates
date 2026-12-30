import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { accentHue, type Profile, type UserStats } from "@playrates/shared";
import ProfilePicture from "../../../components/ProfilePicture";
import AvatarFrame from "../../../components/progress/AvatarFrame";
import BadgeTip from "../../../components/progress/BadgeTip";
import NameText from "../../../components/progress/NameText";
import { bestOf, showcaseOf } from "../../../components/progress/showcase";
import PresenceDot from "../../../components/ui/PresenceDot";
import { usePlayerBadges } from "../../../hooks/queries/useProgress";
import { cn } from "../../../lib/cn";
import {
    formatAverageRating,
    formatCount,
    formatHours,
    plural,
} from "../../../lib/format";
import HeroArt from "../../HomePage/components/HeroArt";
import { toneFor, type HeroGame } from "../../HomePage/lib/heroArt";
import { PROFILE_ART, PROFILE_TOP } from "../lib/profileTop";

interface ProfileHeaderProps {
    profile: Profile;
    /** Their figures, once this viewer may see them and they have loaded. */
    stats?: UserStats;
    /** The picture it all stands on, or "waiting" until it's known. */
    art: HeroGame | "waiting" | undefined;
    /** The friend button, or the owner's controls. */
    action: ReactNode;
    /** Set only on your own profile: makes the picture open the editor. */
    onEditPicture?: () => void;
}

const Figure = ({
    value,
    scale,
    label,
    tone = "text-content",
}: {
    value: string;
    scale?: string;
    label: string;
    tone?: string;
}) => (
    <div className="flex flex-col gap-1.5">
        <dd
            className={cn(
                "font-display text-[1.375rem] leading-none font-semibold tracking-[-0.02em] tabular-nums lg:text-[2rem]",
                tone
            )}
        >
            {value}
            {scale && (
                <span className="text-[0.6em] text-content-secondary">
                    {scale}
                </span>
            )}
        </dd>
        <dt className="order-last text-label text-content-secondary">
            {label}
        </dt>
    </div>
);

/** Whole hours once there are plenty: "1,503h", but "4.5h". */
const hoursText = (hours: number) =>
    hours >= 100 ? `${formatCount(Math.round(hours))}h` : formatHours(hours);

/* As large as it goes on one line beside the picture, whatever its
   length: 24 letters at most, 247px on a phone. */
const nameSize = (length: number) =>
    length > 19
        ? "text-[1.0625rem] sm:text-title lg:text-[2.25rem]"
        : length > 13
          ? "text-[1.375rem] sm:text-title lg:text-[2.75rem]"
          : "text-[1.875rem] lg:text-[3rem]";

/** For a profile with no picture yet: the colour its owner wears. */
const AccentGlow = ({ accent }: { accent: Profile["accent"] }) =>
    createPortal(
        <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[420px]"
            style={{
                backgroundImage: `radial-gradient(90% 100% at 20% 0%, hsl(${accentHue(accent)} 55% 50% / 0.28), transparent 72%)`,
            }}
        />,
        document.body
    );

/** The top of a profile: who they are over a game of theirs, and what you
 *  can do about it. */
const ProfileHeader = ({
    profile,
    stats,
    art,
    action,
    onEditPicture,
}: ProfileHeaderProps) => {
    const { data: badges } = usePlayerBadges(profile.username);
    const best = badges && bestOf(badges);
    const pinned = badges ? showcaseOf(badges) : [];
    // Only on your own: someone else's counts aren't yours to see.
    const values = new Map(badges?.progress?.map((p) => [p.badge, p.value]));

    const waiting = art === "waiting";
    const game = waiting ? undefined : art;
    const dark = waiting || toneFor(game) === "dark";

    const figures = (
        <dl className="flex justify-between gap-x-4 max-sm:has-[>:last-child:nth-child(-n+3)]:justify-start max-sm:has-[>:last-child:nth-child(-n+3)]:gap-x-9 sm:justify-start sm:gap-x-10">
            <Figure
                value={formatCount(profile.level)}
                label="level"
                tone="text-accent-content"
            />
            {!!stats?.gameCount && (
                <Figure
                    value={formatCount(stats.gameCount)}
                    label={plural(stats.gameCount, "game")}
                />
            )}
            {!!stats?.hoursPlayed && (
                <Figure value={hoursText(stats.hoursPlayed)!} label="played" />
            )}
            {/* Nothing rated yet is no average, not "–/10". */}
            {stats && stats.averageRating !== null && (
                <Figure
                    value={formatAverageRating(stats.averageRating)}
                    scale="/10"
                    label="average"
                    tone="text-brand-text"
                />
            )}
        </dl>
    );

    return (
        <section
            className={cn(
                "flex flex-col pb-2 text-content",
                game || waiting ? PROFILE_TOP : "pt-8 lg:pt-16",
                dark && "dark"
            )}
        >
            {game || waiting ? (
                <HeroArt
                    game={game}
                    waiting={waiting}
                    className={PROFILE_ART}
                />
            ) : (
                <AccentGlow accent={profile.accent} />
            )}
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-5 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:items-end lg:gap-x-8">
                <span className="relative inline-block shrink-0">
                    <AvatarFrame frame={profile.frame} size="xl">
                        <span className="relative inline-block rounded-full">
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
                <div className="flex min-w-0 flex-col items-start gap-2 lg:gap-4">
                    <span className="flex max-w-full flex-wrap items-center gap-x-4 gap-y-2">
                        <h1
                            className={cn(
                                "font-display leading-[1.1] font-semibold tracking-[-0.025em] break-words",
                                nameSize(profile.username.length)
                            )}
                        >
                            <NameText
                                font={profile.nameFont}
                                colour={profile.nameColour}
                            >
                                {profile.username}
                            </NameText>
                        </h1>
                        {profile.online && (
                            <span className="sr-only">Online</span>
                        )}
                        {pinned.length > 0 && (
                            <ul
                                aria-label="Pinned badges"
                                className="flex flex-wrap gap-2"
                            >
                                {pinned.map(({ def, metal }) => (
                                    <li key={def.key} className="flex">
                                        <BadgeTip
                                            badge={def}
                                            metal={metal}
                                            rarity={
                                                best?.get(def.key)?.rarity ?? 0
                                            }
                                            value={values.get(def.key)}
                                        />
                                    </li>
                                ))}
                            </ul>
                        )}
                    </span>
                    <div className="hidden lg:block">{figures}</div>
                </div>
                <div className="col-span-2 lg:hidden">{figures}</div>
                <div className="col-span-2 flex gap-2 max-sm:justify-end lg:col-span-1">
                    {action}
                </div>
            </div>
        </section>
    );
};

export default ProfileHeader;
