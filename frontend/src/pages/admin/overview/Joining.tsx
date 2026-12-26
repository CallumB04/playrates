import { useState } from "react";
import type { AdminRange, AdminWelcome } from "@playrates/shared";
import ProfilePicture from "../../../components/ProfilePicture";
import { cardClass } from "../../../components/ui/cardClass";
import { EmptyNote } from "../../../components/ui/EmptyPlate";
import { Skeleton } from "../../../components/ui/Skeleton";
import { useAdminWelcome } from "../../../hooks/queries/useAdmin";
import { cn } from "../../../lib/cn";
import { formatCount, formatDate, relativeTime } from "../../../lib/format";
import SectionHeader from "../components/SectionHeader";
import { RANGE_LABELS } from "../lib/adminFormat";
import { JOIN_STEP_LABELS } from "../lib/welcomePath";
import JourneyPlot from "./JourneyPlot";
import UserModal from "../users/UserModal";

const Stuck = ({ data }: { data: AdminWelcome }) => {
    const [openId, setOpenId] = useState<string | null>(null);
    return (
        <div>
            <h3 className="mb-1 text-label text-content-secondary">
                Latest to stop
            </h3>
            <ul className="grid gap-x-6 sm:grid-cols-2">
                {data.stuck.map(({ person, step, joinedAt }) => (
                    <li key={person.id}>
                        <button
                            type="button"
                            aria-haspopup="dialog"
                            onClick={() => setOpenId(person.id)}
                            className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-left lift hover:bg-surface-hover"
                        >
                            <span aria-hidden className="shrink-0 [&>*]:size-8">
                                <ProfilePicture
                                    variant="nav"
                                    file={person.avatarUrl ?? ""}
                                    accent={person.accent}
                                    username={person.username}
                                    link={false}
                                />
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className="block truncate text-body-sm font-medium text-content">
                                    {person.username}
                                </span>
                                <span className="block text-label-sm text-content-muted">
                                    {JOIN_STEP_LABELS[step]} · joined{" "}
                                    {relativeTime(joinedAt)}
                                </span>
                            </span>
                        </button>
                    </li>
                ))}
            </ul>
            {openId && (
                <UserModal userId={openId} onClose={() => setOpenId(null)} />
            )}
        </div>
    );
};

/** How far the people who join get, from signing up to a first game, and
 *  the latest who stopped on the way. */
const Joining = ({ range }: { range: AdminRange }) => {
    const { data, isPending, isPlaceholderData } = useAdminWelcome(range);
    const period = RANGE_LABELS[range];
    return (
        <section className="flex flex-col gap-4">
            <SectionHeader
                title="New member journey"
                note={
                    data?.since
                        ? `Joined in the last ${period}, counted from ${formatDate(data.since)}`
                        : `Joined in the last ${period}`
                }
                className="mb-0"
            />
            {isPending ? (
                <Skeleton className="h-96 rounded-lg" />
            ) : !data ? (
                <EmptyNote>This didn’t load. Health says why.</EmptyNote>
            ) : data.joined === 0 ? (
                <EmptyNote>
                    {data.since
                        ? `No one joined in the last ${period}.`
                        : "Nothing yet. This starts counting with the next person to join."}
                </EmptyNote>
            ) : (
                <div
                    className={cn(
                        "flex flex-col gap-4 transition-opacity",
                        isPlaceholderData && "opacity-60"
                    )}
                >
                    <div className={cardClass("flex flex-col gap-4")}>
                        <JourneyPlot steps={data.steps} joined={data.joined} />
                        {!!data.loggedEarly && (
                            <p className="text-body-sm text-content-secondary">
                                {formatCount(data.loggedEarly)} more logged a
                                game without finishing the steps.
                            </p>
                        )}
                    </div>
                    {data.stuck.length > 0 && <Stuck data={data} />}
                </div>
            )}
        </section>
    );
};

export default Joining;
