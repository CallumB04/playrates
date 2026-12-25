import type { AdminHealth } from "@playrates/shared";
import Button from "../../../components/ui/Button";
import { cardClass } from "../../../components/ui/cardClass";
import EmptyPlate, { EmptyNote } from "../../../components/ui/EmptyPlate";
import { TextSkeleton } from "../../../components/ui/Skeleton";
import { cn } from "../../../lib/cn";
import { formatCount, relativeTime } from "../../../lib/format";
import {
    useAdminAttention,
    useAdminHealth,
    useClientErrors,
    useServerErrors,
} from "../../../hooks/queries/useAdmin";
import AdminPageHeader from "../components/AdminPageHeader";
import SectionHeader from "../components/SectionHeader";
import ShowOlder from "../components/ShowOlder";
import { SeeAllButton, SeeAllModal } from "../components/SeeAll";
import { useSeeAll } from "../components/useSeeAll";
import { headline, systemStates, type SystemState } from "./healthState";
import DatabaseSize from "./DatabaseSize";
import HealthSystems from "./HealthSystems";
import { ErrorList, type ErrorEntry } from "./ErrorRow";

/** What both error feeds have in common. */
interface ErrorsQuery {
    data?: { pages: { data: ErrorEntry[] }[] };
    isPending: boolean;
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
    fetchNextPage: () => unknown;
}

const AllErrors = ({ useErrors }: { useErrors: () => ErrorsQuery }) => {
    const errors = useErrors();
    const entries = errors.data?.pages.flatMap((p) => p.data) ?? [];
    return (
        <>
            <ErrorList entries={entries} hasMore={errors.hasNextPage} />
            <ShowOlder
                hasMore={errors.hasNextPage}
                loading={errors.isFetchingNextPage}
                onClick={() => errors.fetchNextPage()}
                end="That’s every error there has been."
            />
        </>
    );
};

/** The last three; the rest behind a popup. */
const Errors = ({
    title,
    empty,
    lastDay,
    useErrors,
}: {
    title: string;
    empty: string;
    /** How many came in the last day, once that's known. */
    lastDay: number | undefined;
    useErrors: () => ErrorsQuery;
}) => {
    const errors = useErrors();
    const entries = errors.data?.pages[0]?.data ?? [];
    const all = useSeeAll();
    return (
        <section>
            <SectionHeader
                title={title}
                note={
                    lastDay !== undefined &&
                    entries.length > 0 &&
                    `${formatCount(lastDay)} in the last day`
                }
                trailing={
                    entries.length > 0 && <SeeAllButton onClick={all.show} />
                }
            />
            {errors.isPending ? (
                <TextSkeleton lines={3} />
            ) : entries.length === 0 ? (
                <EmptyNote>{empty}</EmptyNote>
            ) : (
                <ErrorList
                    entries={entries}
                    hasMore={errors.hasNextPage}
                    limit={3}
                />
            )}
            {all.open && (
                <SeeAllModal title={title} onClose={all.hide} wide>
                    <AllErrors useErrors={useErrors} />
                </SeeAllModal>
            )}
        </section>
    );
};

const GLOW: Record<SystemState, string> = {
    up: "bg-success/10",
    slow: "bg-warning/12",
    down: "bg-danger/14",
};

/**
 * Checked live when opened, and every minute after. There's no history of it:
 * a site checking itself stops when the site does, so that needs a monitor
 * somewhere else.
 */
const HealthPage = () => {
    const health = useAdminHealth();
    const { data: attention } = useAdminAttention();
    const h = health.data;

    const body = (health: AdminHealth, checkedAt: number) => {
        const states = systemStates(health);
        const lead = headline(states, health.errors.last24h);
        return (
            <section
                aria-label="Right now"
                className={cardClass("relative overflow-hidden", {
                    padding: "none",
                })}
            >
                <span
                    aria-hidden
                    className={cn(
                        "pointer-events-none absolute -top-32 -right-28 size-80 rounded-full blur-3xl",
                        GLOW[lead.state]
                    )}
                />
                <div className="relative px-5 pt-6 sm:px-6 sm:pt-7 lg:px-8">
                    <h2 className="text-label text-content-muted">Right now</h2>
                    <p className="mt-3 max-w-[24ch] font-display text-title text-content">
                        {lead.text}
                    </p>
                    <p className="mt-3 text-label text-content-muted">
                        Checked{" "}
                        {relativeTime(new Date(checkedAt).toISOString())}
                    </p>
                </div>
                <div className="relative mt-5 border-t border-subtle px-5 sm:px-6 lg:px-8">
                    <HealthSystems health={health} />
                </div>
            </section>
        );
    };

    return (
        <>
            <AdminPageHeader
                title="Health"
                actions={
                    <Button
                        variant="secondary"
                        onClick={() => health.refetch()}
                        disabled={health.isFetching}
                        className="w-full sm:w-auto"
                    >
                        {health.isFetching ? "Checking…" : "Check again"}
                    </Button>
                }
            />

            <div className="flex flex-col gap-10">
                {health.isPending ? (
                    <div className={cardClass()}>
                        <TextSkeleton lines={5} />
                    </div>
                ) : health.isError || !h ? (
                    <EmptyPlate
                        title="The API isn’t answering"
                        body="If the rest of the site is down too, it’s the host. This page can’t say more without the API."
                    />
                ) : (
                    body(h, health.dataUpdatedAt)
                )}

                {h?.database.size && <DatabaseSize size={h.database.size} />}

                <Errors
                    title="Failed requests"
                    lastDay={attention?.serverErrors}
                    empty="None. Every request the API fails is kept here, with its stack."
                    useErrors={useServerErrors}
                />
                <Errors
                    title="Browser errors"
                    lastDay={attention?.clientErrors}
                    empty="None. Every crash in someone’s browser is kept here, with its stack."
                    useErrors={useClientErrors}
                />
            </div>
        </>
    );
};

export default HealthPage;
