import { useState } from "react";
import {
    EMAIL_MESSAGE_GROUP_NAMES,
    type AdminEmailMessage,
    type EmailMessageGroup,
    type EmailMessageStatus,
} from "@playrates/shared";
import { cardClass } from "../../../components/ui/cardClass";
import Dropdown from "../../../components/ui/Dropdown";
import EmptyPlate, { EmptyNote } from "../../../components/ui/EmptyPlate";
import { TextSkeleton } from "../../../components/ui/Skeleton";
import LedgerRow, { LedgerList } from "../../../components/ui/LedgerRow";
import ProfilePicture from "../../../components/ProfilePicture";
import { plateClass } from "../../../components/ui/plateClass";
import { cn } from "../../../lib/cn";
import { formatCount, relativeTime } from "../../../lib/format";
import { useAdminEmailMessages } from "../../../hooks/queries/useAdmin";
import RunRow from "../components/RunRow";
import SectionHeader from "../components/SectionHeader";
import ShowOlder from "../components/ShowOlder";
import { SeeAllButton, SeeAllModal } from "../components/SeeAll";
import { useSeeAll } from "../components/useSeeAll";
import { gather, runCount, type Gathered } from "../lib/gather";
import { groupByDay, timeInDay } from "../lib/plot";
import { GROUP_LABELS, kindLabel, statusMark } from "./emailStatsView";

const at = (iso: string) =>
    new Date(iso).toLocaleString("en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
    });

const Face = ({
    email,
    small = false,
}: {
    email: AdminEmailMessage;
    small?: boolean;
}) =>
    email.member ? (
        <span
            className={cn(
                "shrink-0",
                small ? "block [&>*]:size-6" : "[&>*]:size-9"
            )}
        >
            <ProfilePicture
                variant="nav"
                file={email.member.avatarUrl ?? ""}
                accent={email.member.accent}
                username={email.member.username}
                link={false}
            />
        </span>
    ) : (
        <span
            aria-hidden
            className={cn(
                "block shrink-0 rounded-full border border-dashed border-strong",
                small ? "size-6" : "size-9"
            )}
        />
    );

/** Two of them, overlapped, in the width of one. */
const Faces = ({ emails }: { emails: AdminEmailMessage[] }) => (
    <span className="relative size-9 shrink-0 [&>*]:absolute">
        {emails.slice(0, 2).map((email, i) => (
            <span
                key={email.id}
                className={i === 0 ? "right-0 bottom-0 z-1" : "top-0 left-0"}
            >
                <Face email={email} small />
            </span>
        ))}
    </span>
);

const EmailRow = ({
    email,
    day,
    nested = false,
}: {
    email: AdminEmailMessage;
    day: string;
    /** One of many of the same email, under a row that says which. */
    nested?: boolean;
}) => {
    const [open, setOpen] = useState(false);
    const mark = statusMark(email.status);

    return (
        <li>
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                className={cn(
                    "flex w-full cursor-pointer items-center gap-3 rounded-md px-2 py-2.5 text-left lift hover:bg-surface-hover",
                    "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand",
                    open && "bg-surface-hover"
                )}
            >
                <Face email={email} />
                <span className="min-w-0 flex-1">
                    <span className="block text-body-sm break-words text-content-secondary">
                        {nested ? (
                            (email.member?.username ?? email.to)
                        ) : (
                            <>
                                <span className="font-medium text-content">
                                    {email.subject}
                                </span>{" "}
                                to {email.member?.username ?? email.to}
                            </>
                        )}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-label-sm text-content-muted">
                        <span className={mark.className}>{mark.label}</span>
                        {!nested && <span>{kindLabel(email.kind)}</span>}
                        <time dateTime={email.sentAt}>
                            {timeInDay(email.sentAt, day) ||
                                relativeTime(email.sentAt)}
                        </time>
                    </span>
                </span>
            </button>

            {open && (
                <div className="pb-2 pl-2 sm:pl-14">
                    <div
                        className={plateClass(
                            "pressed",
                            "shallow",
                            "px-3.5 py-3"
                        )}
                    >
                        <LedgerList>
                            <LedgerRow
                                label="To"
                                value={
                                    <span className="break-all">
                                        {email.to}
                                    </span>
                                }
                            />
                            <LedgerRow
                                label="What became of it"
                                value={
                                    <span className={mark.className}>
                                        {mark.label}
                                    </span>
                                }
                            />
                            {email.detail && (
                                <LedgerRow
                                    label="Why"
                                    value={
                                        <span className="break-words">
                                            {email.detail}
                                        </span>
                                    }
                                />
                            )}
                            <LedgerRow label="Sent" value={at(email.sentAt)} />
                            <LedgerRow
                                label="Last heard"
                                value={at(email.updatedAt)}
                            />
                            <LedgerRow
                                label="Recorded as"
                                value={email.kind}
                                rule={false}
                            />
                        </LedgerList>
                    </div>
                </div>
            )}
        </li>
    );
};

/** The same email to many people: what it was, and what became of them. */
const EmailRun = ({
    run,
    day,
}: {
    run: Gathered<AdminEmailMessage>;
    day: string;
}) => {
    const first = run.items[0]!;
    if (run.items.length === 1) return <EmailRow email={first} day={day} />;
    const statuses = new Map<EmailMessageStatus, number>();
    for (const { status } of run.items)
        statuses.set(status, (statuses.get(status) ?? 0) + 1);
    return (
        <RunRow
            leading={<Faces emails={run.items} />}
            meta={
                <>
                    {[...statuses].map(([status, n]) => (
                        <span
                            key={status}
                            className={statusMark(status).className}
                        >
                            {formatCount(n)}{" "}
                            {statusMark(status).label.toLowerCase()}
                        </span>
                    ))}
                    <span>{kindLabel(first.kind)}</span>
                    <time dateTime={first.sentAt}>
                        {timeInDay(first.sentAt, day) ||
                            relativeTime(first.sentAt)}
                    </time>
                </>
            }
            renderItems={() =>
                run.items.map((email) => (
                    <EmailRow key={email.id} email={email} day={day} nested />
                ))
            }
        >
            <span className="font-medium text-content">{first.subject}</span> to{" "}
            {runCount(run)} people
        </RunRow>
    );
};

const runKey = (e: AdminEmailMessage) => `${e.kind}|${e.subject}`;

const Days = ({
    emails,
    compact = false,
    hasMore = false,
    limit,
}: {
    emails: AdminEmailMessage[];
    compact?: boolean;
    /** Older ones than these are still to load. */
    hasMore?: boolean;
    /** Show only the first few rows. */
    limit?: number;
}) => (
    <div
        className={
            compact
                ? undefined
                : cardClass("px-1.5 pt-1 pb-2 sm:px-2", { padding: "none" })
        }
    >
        {groupByDay(
            gather(
                emails,
                (e) => e.sentAt,
                runKey,
                hasMore,
                (e) => e.broadcast ?? false
            ).slice(0, limit),
            (run) => run.items[0]!.sentAt
        ).map((day) => (
            <section key={day.key}>
                <h3 className="px-2 pt-3.5 pb-1 text-label text-content-muted">
                    {day.label}
                </h3>
                <ul className="flex flex-col">
                    {day.items.map((run) => (
                        <EmailRun
                            key={run.items[0]!.id}
                            run={run}
                            day={day.label}
                        />
                    ))}
                </ul>
            </section>
        ))}
    </div>
);

/** Every email in the last 30 days, filterable, behind "See all". */
const FullLog = () => {
    const [group, setGroup] = useState<EmailMessageGroup | undefined>();
    const feed = useAdminEmailMessages({ group });
    const emails = feed.data?.pages.flatMap((page) => page.data) ?? [];

    return (
        <>
            <Dropdown
                aria-label="What to show"
                value={group ?? ""}
                onChange={(value) =>
                    setGroup(
                        (value || undefined) as EmailMessageGroup | undefined
                    )
                }
                options={[
                    { value: "", label: "Everything" },
                    ...EMAIL_MESSAGE_GROUP_NAMES.map((name) => ({
                        value: name,
                        label: GROUP_LABELS[name],
                    })),
                ]}
                className="mb-4 sm:w-60"
            />
            {feed.isPending ? (
                <TextSkeleton lines={6} />
            ) : emails.length === 0 ? (
                <EmptyPlate title="Nothing of that kind in 30 days" />
            ) : (
                <div
                    className={cn(
                        "transition-opacity",
                        feed.isPlaceholderData && "opacity-60"
                    )}
                >
                    <Days emails={emails} hasMore={feed.hasNextPage} />
                    <ShowOlder
                        hasMore={feed.hasNextPage}
                        loading={feed.isFetchingNextPage}
                        onClick={() => feed.fetchNextPage()}
                        end="Nothing older: the log keeps 30 days."
                    />
                </div>
            )}
        </>
    );
};

/** The last few emails and who they went to; the rest behind a popup. */
const EmailLog = () => {
    const feed = useAdminEmailMessages({});
    const emails = feed.data?.pages[0]?.data ?? [];
    const all = useSeeAll();

    return (
        <section aria-label="Who got what">
            <SectionHeader
                title="Who got what"
                trailing={
                    emails.length > 0 && <SeeAllButton onClick={all.show} />
                }
            />
            {feed.isPending ? (
                <TextSkeleton lines={5} />
            ) : emails.length === 0 ? (
                <EmptyNote>
                    Nothing in the last 30 days. Each email shows here with who
                    it went to and whether it arrived.
                </EmptyNote>
            ) : (
                <Days emails={emails} hasMore={feed.hasNextPage} limit={5} />
            )}
            {all.open && (
                <SeeAllModal
                    title="Every email, last 30 days"
                    onClose={all.hide}
                    wide
                >
                    <FullLog />
                </SeeAllModal>
            )}
        </section>
    );
};

/** One member's last few, inside their detail. */
export const MemberEmails = ({ userId }: { userId: string }) => {
    const feed = useAdminEmailMessages({ userId }, 5);
    const emails = feed.data?.pages[0]?.data ?? [];

    if (feed.isPending) return <TextSkeleton lines={3} />;
    if (emails.length === 0) {
        return <EmptyNote>None in the last 30 days.</EmptyNote>;
    }
    return <Days emails={emails} compact />;
};

export default EmailLog;
