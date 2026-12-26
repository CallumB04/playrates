import { useState } from "react";
import { Link } from "react-router-dom";
import type { LeaderboardPeriod } from "@playrates/shared";
import ProfilePicture from "../../../components/ProfilePicture";
import AvatarFrame from "../../../components/progress/AvatarFrame";
import NameText from "../../../components/progress/NameText";
import AsideCard from "../../../components/ui/AsideCard";
import SegmentedChoice from "../../../components/ui/SegmentedChoice";
import { Skeleton } from "../../../components/ui/Skeleton";
import { useLeaderboard } from "../../../hooks/queries/useProgress";
import { cn } from "../../../lib/cn";
import { formatCount } from "../../../lib/format";
import { profilePath } from "../../../lib/profilePaths";
import { topWithYou } from "../lib/topWithYou";

const BOARD_LABELS: Record<LeaderboardPeriod, string> = {
    week: "XP this week",
    month: "XP this month",
    all: "XP all time",
};

const FriendsLeaderboard = () => {
    const [period, setPeriod] = useState<LeaderboardPeriod>("week");
    const { data: rows, isLoading } = useLeaderboard(period);
    const shown = topWithYou(rows ?? []);

    return (
        <AsideCard title="Friends" bodyClassName="pb-1.5">
            <div className="px-3 pb-2">
                <SegmentedChoice
                    label="Leaderboard period"
                    segments={[
                        { value: "week", label: "Week" },
                        { value: "month", label: "Month" },
                        { value: "all", label: "All time" },
                    ]}
                    value={period}
                    onChange={setPeriod}
                    fill
                />
            </div>
            {isLoading ? (
                <div className="flex flex-col gap-2 px-3 pb-2">
                    {[0, 1, 2].map((i) => (
                        <Skeleton key={i} className="h-10 rounded-md" />
                    ))}
                </div>
            ) : (rows?.length ?? 0) <= 1 ? (
                <div className="flex flex-col items-start gap-2 px-3 pb-2">
                    <p className="text-body-sm text-content-muted">
                        Add friends to see them here.
                    </p>
                </div>
            ) : (
                <>
                    <p className="flex justify-between px-3 pb-1 text-label-sm text-content-muted">
                        <span>Ranked by XP earned</span>
                        <span>{BOARD_LABELS[period]}</span>
                    </p>
                    <ol>
                        {shown.map((r) => (
                            <li key={r.username}>
                                <Link
                                    to={profilePath(r.username)}
                                    className={cn(
                                        "flex min-h-11 items-center gap-2.5 px-3 py-1.5 hover:bg-surface-hover",
                                        r.isYou && "bg-brand-subtle"
                                    )}
                                >
                                    <span
                                        className={cn(
                                            "w-4 text-center font-mono text-label-sm font-bold",
                                            r.rank === 1
                                                ? "text-medal-gold"
                                                : r.rank === 2
                                                  ? "text-medal-silver"
                                                  : r.rank === 3
                                                    ? "text-medal-bronze"
                                                    : "text-content-muted"
                                        )}
                                    >
                                        {r.rank}
                                    </span>
                                    <AvatarFrame frame={r.frame} size="sm">
                                        <ProfilePicture
                                            variant="nav"
                                            file={r.avatarUrl ?? ""}
                                            username={r.username}
                                            link={false}
                                        />
                                    </AvatarFrame>
                                    <span className="min-w-0 flex-1 truncate font-display text-[15px] font-semibold text-content">
                                        {r.isYou ? (
                                            "You"
                                        ) : (
                                            <NameText
                                                font={r.nameFont}
                                                colour={r.nameColour}
                                            >
                                                {r.username}
                                            </NameText>
                                        )}
                                        <span className="ml-1.5 font-mono text-label-sm font-normal text-content-muted">
                                            Lv {r.level}
                                        </span>
                                    </span>
                                    <span className="font-mono text-label font-semibold text-content tabular-nums">
                                        {formatCount(r.xp)}
                                        <span className="ml-0.5 text-label-sm font-normal text-content-muted">
                                            XP
                                        </span>
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ol>
                </>
            )}
        </AsideCard>
    );
};

export default FriendsLeaderboard;
