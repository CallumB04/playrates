import { useState } from "react";
import type { AdminRange } from "@playrates/shared";
import EmptyPlate from "../../../components/ui/EmptyPlate";
import ShowMoreToggle from "../../../components/ui/ShowMoreToggle";
import { Skeleton, TextSkeleton } from "../../../components/ui/Skeleton";
import GameCover from "../../../components/game/GameCover";
import ProfilePicture from "../../../components/ProfilePicture";
import { cn } from "../../../lib/cn";
import { formatCount } from "../../../lib/format";
import {
    useAdminMetric,
    useAdminOverview,
} from "../../../hooks/queries/useAdmin";
import AdminPageHeader from "../components/AdminPageHeader";
import PeriodChoice from "../components/PeriodChoice";
import SectionHeader from "../components/SectionHeader";
import { RANGE_LABELS } from "../lib/adminFormat";
import { useAdminRange } from "../lib/useAdminRange";
import Glance from "./Glance";
import InsightCard from "./InsightCard";
import KeyFigures from "./KeyFigures";
import NeedsYou from "./NeedsYou";
import OnboardingCard from "./OnboardingCard";
import { LogsPopup, RepliesPopup, ReviewsPopup } from "./popups/ActivityPopups";
import {
    HealthPopup,
    MostActivePopup,
    MostLoggedPopup,
    StayingPopup,
} from "./popups/OtherPopups";
import {
    ActiveUsersPopup,
    SignupsPopup,
    TotalUsersPopup,
} from "./popups/PeoplePopups";

type Open =
    | "total"
    | "active"
    | "signups"
    | "logs"
    | "reviews"
    | "replies"
    | "staying"
    | "mostActive"
    | "mostLogged"
    | "health";

/** A ranked row inside a card: plain, since the card itself is the button. */
const Ranked = ({
    n,
    leads,
    lead,
    label,
    count,
    unit,
}: {
    n: number;
    /** Level with the first, so marked the same. */
    leads: boolean;
    lead: React.ReactNode;
    label: string;
    count: number;
    unit: [string, string];
}) => (
    <li className="flex items-center gap-3 py-1.5">
        <span
            className={cn(
                "w-5 shrink-0 font-mono text-label-sm",
                leads ? "font-semibold text-brand-text" : "text-content-muted"
            )}
        >
            #{n}
        </span>
        {lead}
        <span className="min-w-0 flex-1 truncate text-body-sm font-medium text-content">
            {label}
        </span>
        <span className="shrink-0 text-label-sm text-content-muted">
            <span className="font-mono text-content-secondary">
                {formatCount(count)}
            </span>{" "}
            {count === 1 ? unit[0] : unit[1]}
        </span>
    </li>
);

const Leaders = ({
    range,
    open,
}: {
    range: AdminRange;
    open: (o: Open) => void;
}) => {
    const { data: users } = useAdminMetric("users", range);
    const { data: logs } = useAdminMetric("logs", range);
    const people =
        users?.metric === "users" ? users.mostActive.slice(0, 5) : null;
    const games = logs?.metric === "logs" ? logs.topGames.slice(0, 5) : null;
    const span = RANGE_LABELS[range];

    return (
        <div className="grid gap-4 md:grid-cols-2">
            <InsightCard
                label={`Most active people · last ${span}`}
                onOpen={() => open("mostActive")}
            >
                {!people ? (
                    <TextSkeleton lines={5} />
                ) : people.length === 0 ? (
                    <p className="text-body-sm text-content-muted">
                        Nobody did anything in this time.
                    </p>
                ) : (
                    <ol>
                        {people.map((p, i) => (
                            <Ranked
                                key={p.username}
                                n={i + 1}
                                leads={p.count === people[0]!.count}
                                label={p.username}
                                count={p.count}
                                unit={["action", "actions"]}
                                lead={
                                    <span className="shrink-0 [&>*]:size-8">
                                        <ProfilePicture
                                            variant="nav"
                                            file={p.avatarUrl ?? ""}
                                            accent={p.accent}
                                            username={p.username}
                                            link={false}
                                        />
                                    </span>
                                }
                            />
                        ))}
                    </ol>
                )}
            </InsightCard>
            <InsightCard
                label={`Most logged games · last ${span}`}
                onOpen={() => open("mostLogged")}
            >
                {!games ? (
                    <TextSkeleton lines={5} />
                ) : games.length === 0 ? (
                    <p className="text-body-sm text-content-muted">
                        Nobody logged a game in this time.
                    </p>
                ) : (
                    <ol>
                        {games.map((g, i) => (
                            <Ranked
                                key={g.id}
                                n={i + 1}
                                leads={g.count === games[0]!.count}
                                label={g.title}
                                count={g.count}
                                unit={["log", "logs"]}
                                lead={
                                    <GameCover
                                        coverUrl={g.coverUrl}
                                        title={g.title}
                                        className="aspect-3/4 w-6 shrink-0 overflow-hidden rounded-[4px]"
                                    />
                                }
                            />
                        ))}
                    </ol>
                )}
            </InsightCard>
        </div>
    );
};

const Loading = () => (
    <div className="flex flex-col gap-4" aria-busy="true">
        <div className="grid gap-4 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-38 rounded-lg" />
            ))}
        </div>
        <Skeleton className="h-60 rounded-lg" />
    </div>
);

/**
 * One look each morning: what needs the admin, who's here and who's new,
 * how far new people get, then the best figure from each of the other views.
 * What the first screen doesn't hold is behind a card.
 */
const OverviewPage = () => {
    const [range, setRange] = useAdminRange();
    const [open, setOpen] = useState<Open | null>(null);
    const [more, setMore] = useState(false);
    const { data, isPending, isError, isPlaceholderData } =
        useAdminOverview(range);
    const close = () => setOpen(null);

    return (
        <>
            <AdminPageHeader title="Overview" />

            <div className="flex flex-col gap-7">
                <NeedsYou onHealth={() => setOpen("health")} />

                <section aria-labelledby="how-its-going">
                    <SectionHeader
                        id="how-its-going"
                        title="How it’s going"
                        className="mb-3 items-center max-sm:gap-y-3"
                        trailing={
                            <PeriodChoice value={range} onChange={setRange} />
                        }
                    />
                    {isError ? (
                        <EmptyPlate
                            title="The numbers didn’t load"
                            body="The API or the database isn’t answering. Health says which."
                        />
                    ) : isPending || !data ? (
                        <Loading />
                    ) : (
                        <div
                            className={cn(
                                "flex flex-col gap-4 transition-opacity",
                                isPlaceholderData && "opacity-60"
                            )}
                        >
                            <KeyFigures data={data} open={setOpen} />
                            <OnboardingCard range={range} />
                            <Glance data={data} open={setOpen} />
                            <ShowMoreToggle
                                open={more}
                                onToggle={() => setMore((was) => !was)}
                                moreLabel="Most active people and games"
                                className="self-start"
                            />
                            {more && <Leaders range={range} open={setOpen} />}
                        </div>
                    )}
                </section>
            </div>

            {data && open === "total" && (
                <TotalUsersPopup data={data} onClose={close} />
            )}
            {data && open === "active" && (
                <ActiveUsersPopup data={data} onClose={close} />
            )}
            {data && open === "signups" && (
                <SignupsPopup data={data} onClose={close} />
            )}
            {data && open === "logs" && (
                <LogsPopup data={data} onClose={close} />
            )}
            {data && open === "reviews" && (
                <ReviewsPopup data={data} onClose={close} />
            )}
            {data && open === "replies" && (
                <RepliesPopup data={data} onClose={close} />
            )}
            {open === "staying" && (
                <StayingPopup range={range} onClose={close} />
            )}
            {open === "mostActive" && (
                <MostActivePopup range={range} onClose={close} />
            )}
            {open === "mostLogged" && (
                <MostLoggedPopup range={range} onClose={close} />
            )}
            {open === "health" && <HealthPopup onClose={close} />}
        </>
    );
};

export default OverviewPage;
