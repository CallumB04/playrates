import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Award, Flame, ListChecks, Store } from "lucide-react";
import type { Progress } from "@playrates/shared";
import ProfilePicture from "../../../components/ProfilePicture";
import TourButton from "../../../components/journey/TourButton";
import AvatarFrame from "../../../components/progress/AvatarFrame";
import { nextReward } from "../../../components/progress/rewardText";
import { TokenCoin } from "../../../components/progress/TokenAmount";
import XpBar from "../../../components/progress/XpBar";
import XpInfo from "../../../components/progress/XpInfo";
import { buttonClass } from "../../../components/ui/buttonClass";
import { cardClass } from "../../../components/ui/cardClass";
import { Skeleton } from "../../../components/ui/Skeleton";
import { useAuth } from "../../../contexts/AuthContext";
import { usePlayerBadges } from "../../../hooks/queries/useProgress";
import { cn } from "../../../lib/cn";
import { formatCount } from "../../../lib/format";
import { profilePath } from "../../../lib/profilePaths";

const ProgressHeader = ({ data }: { data: Progress }) => {
    const { user } = useAuth();
    const { data: badges } = usePlayerBadges(user?.username ?? "", !!user);
    if (!user) return null;
    const reward = nextReward(data.level.level);
    const tasks = [...data.quests.week, ...data.quests.month];

    return (
        // No card: a page's own header sits on the page.
        <header className="flex flex-col gap-5">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:gap-6">
                <div className="flex min-w-0 flex-1 items-center gap-4 sm:gap-6">
                    <AvatarFrame
                        frame={data.frame}
                        size="xl"
                        className="shrink-0"
                    >
                        <ProfilePicture
                            variant="profileHeader"
                            file={user.avatarUrl ?? ""}
                            username={user.username}
                            accent={user.accent}
                            link={false}
                        />
                    </AvatarFrame>
                    <div className="min-w-0 flex-1">
                        <h1 className="flex items-baseline gap-2 font-display leading-none font-bold text-content">
                            <span className="text-[22px] text-content-secondary sm:text-[28px]">
                                Level
                            </span>
                            <span className="text-[44px] tracking-tight sm:text-[64px]">
                                {data.level.level}
                            </span>
                        </h1>
                        <div className="mt-2 flex max-w-xl items-start gap-2">
                            <XpBar level={data.level} className="flex-1" />
                            {/* Centred on the bar rather than the bar and
                                its labels together. */}
                            <div className="-mt-[7px]">
                                <XpInfo />
                            </div>
                        </div>
                        {reward && (
                            <p className="mt-1 text-label-sm text-content-muted">
                                Level {reward.level} unlocks {reward.phrase}
                            </p>
                        )}
                        <TourButton className="mt-3" />
                    </div>
                </div>

                <Link
                    to="/shop"
                    className={buttonClass(
                        "secondary",
                        "w-full gap-2 sm:w-auto sm:self-start",
                        "md"
                    )}
                >
                    <Store size={16} aria-hidden />
                    Shop
                </Link>
            </div>

            <ul
                aria-label="At a glance"
                className={cardClass(
                    "grid grid-cols-4 divide-x divide-subtle overflow-hidden",
                    { padding: "none" }
                )}
            >
                <Figure
                    icon={<TokenCoin className="size-3.5" />}
                    label="Tokens"
                    value={formatCount(data.tokens)}
                    to="/shop"
                />
                <Figure
                    icon={
                        <Flame size={14} aria-hidden className="text-flame" />
                    }
                    label="Streak"
                    longLabel="Week streak"
                    value={data.streak.weeks}
                />
                <Figure
                    icon={
                        <Award
                            size={14}
                            aria-hidden
                            className="text-brand-text"
                        />
                    }
                    label="Badges"
                    value={
                        badges ? (
                            badges.held.length
                        ) : (
                            // 1em: as tall as the figure it stands in for.
                            <Skeleton className="inline-block h-[1em] w-6 align-top" />
                        )
                    }
                    to={profilePath(user.username, "badges")}
                />
                <Figure
                    icon={
                        <ListChecks
                            size={14}
                            aria-hidden
                            className="text-action"
                        />
                    }
                    label="Tasks"
                    longLabel="Tasks done"
                    value={`${tasks.filter((t) => t.done).length}/${tasks.length}`}
                />
            </ul>
        </header>
    );
};

/** One figure in the band under the header, the way the home page lays out
 *  your shelves: the label over the number, divided by hairlines. */
const Figure = ({
    icon,
    label,
    longLabel,
    value,
    to,
}: {
    icon: ReactNode;
    label: string;
    /** Where there's room for it; a phone gets the short one. */
    longLabel?: string;
    value: ReactNode;
    to?: string;
}) => {
    const body = (
        <>
            <span className="flex items-center gap-1.5 text-label-sm text-content-muted group-hover:text-content-secondary lg:text-label">
                {icon}
                {longLabel ? (
                    <>
                        <span className="sm:hidden">{label}</span>
                        <span className="hidden sm:inline">{longLabel}</span>
                    </>
                ) : (
                    label
                )}
            </span>
            <span className="font-mono text-lg leading-none font-medium text-content tabular-nums sm:text-xl lg:text-[28px]">
                {value}
            </span>
        </>
    );
    const className =
        "flex min-h-11 flex-col items-center justify-center gap-1.5 px-1 py-3 sm:items-start sm:gap-2 sm:px-4 lg:px-5 lg:py-4";
    return (
        <li>
            {to ? (
                <Link
                    to={to}
                    className={cn(
                        className,
                        "group h-full transition-colors hover:bg-surface-hover/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
                    )}
                >
                    {body}
                </Link>
            ) : (
                <div className={cn(className, "h-full")}>{body}</div>
            )}
        </li>
    );
};

export default ProgressHeader;
