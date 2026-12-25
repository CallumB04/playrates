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
import { RANGE_LABELS, share } from "../lib/adminFormat";
import { JOIN_STEP_LABELS } from "../lib/welcomePath";
import UserModal from "../users/UserModal";

const Step = ({
    label,
    reached,
    joined,
    stopped = 0,
    skipped = 0,
    worst = false,
}: {
    label: string;
    reached: number;
    joined: number;
    stopped?: number;
    skipped?: number;
    /** Loses more people than any other step. */
    worst?: boolean;
}) => (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 py-2 sm:grid-cols-[11rem_minmax(0,1fr)_6rem_11rem]">
        <span className="text-body-sm font-medium text-content">{label}</span>
        <span
            aria-hidden
            className="h-1.5 overflow-hidden rounded-full bg-surface-sunken max-sm:order-1 max-sm:col-span-full"
        >
            <span
                className="block h-full rounded-full bg-brand"
                style={{ width: share(reached, joined).replace("–", "0") }}
            />
        </span>
        <span className="text-right font-mono text-label-sm text-content-muted">
            <span className="text-content">{formatCount(reached)}</span>{" "}
            {share(reached, joined)}
        </span>
        <span className="text-label-sm text-content-muted empty:hidden max-sm:order-2 max-sm:col-span-full">
            {stopped > 0 && (
                <span className={cn(worst && "font-medium text-warning")}>
                    {formatCount(stopped)} stopped here
                </span>
            )}
            {stopped > 0 && skipped > 0 && " · "}
            {skipped > 0 && `${formatCount(skipped)} skipped it`}
        </span>
    </li>
);

const Steps = ({ data }: { data: AdminWelcome }) => {
    const most = Math.max(...data.steps.map((s) => s.stopped));
    return (
        <ol className={cardClass("flex flex-col")}>
            {data.steps.map((s) => (
                <Step
                    key={s.step}
                    label={JOIN_STEP_LABELS[s.step]}
                    reached={s.reached}
                    joined={data.joined}
                    stopped={s.stopped}
                    skipped={s.skipped}
                    worst={s.stopped === most}
                />
            ))}
            <Step
                label="Logged a game"
                reached={data.logged}
                joined={data.joined}
            />
        </ol>
    );
};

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
 *  the step that loses them. */
const Joining = ({ range }: { range: AdminRange }) => {
    const { data, isPending, isPlaceholderData } = useAdminWelcome(range);
    const period = RANGE_LABELS[range];
    return (
        <section className="flex flex-col gap-4">
            <SectionHeader
                title="Where new members stop"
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
                    <Steps data={data} />
                    {data.imported > 0 && (
                        <p className="text-label-sm text-content-muted">
                            {formatCount(data.imported)} left for the Steam
                            import, which isn’t counted as stopping.
                        </p>
                    )}
                    {data.stuck.length > 0 && <Stuck data={data} />}
                </div>
            )}
        </section>
    );
};

export default Joining;
