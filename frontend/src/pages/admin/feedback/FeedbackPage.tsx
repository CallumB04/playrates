import { useState } from "react";
import { Link } from "react-router-dom";
import {
    FEEDBACK_KIND_LABELS,
    FEEDBACK_KINDS,
    type AdminFeedback,
    type FeedbackFilter,
    type FeedbackKind,
    type FeedbackSummary,
} from "@playrates/shared";
import ProfilePicture from "../../../components/ProfilePicture";
import Button from "../../../components/ui/Button";
import { cardClass } from "../../../components/ui/cardClass";
import Dropdown from "../../../components/ui/Dropdown";
import EmptyPlate, { EmptyNote } from "../../../components/ui/EmptyPlate";
import { figureClass } from "../../../components/ui/figureClass";
import Pagination, {
    PaginationSummary,
} from "../../../components/ui/Pagination";
import SegmentedChoice from "../../../components/ui/SegmentedChoice";
import { Skeleton, TextSkeleton } from "../../../components/ui/Skeleton";
import Tag from "../../../components/ui/Tag";
import { useNotify } from "../../../contexts/NotificationContext";
import {
    useAdminFeedback,
    useFeedbackSummary,
    useMarkFeedback,
} from "../../../hooks/queries/useFeedback";
import { usePagination } from "../../../hooks/usePagination";
import { cn } from "../../../lib/cn";
import {
    formatCount,
    formatDate,
    plural,
    relativeTime,
} from "../../../lib/format";
import AdminPageHeader from "../components/AdminPageHeader";
import LinePlot from "../components/LinePlot";

const PER_PAGE = 25;

const Average = ({ summary }: { summary: FeedbackSummary }) => (
    <section aria-label="Average" className={cardClass("flex flex-col")}>
        <h3 className="text-label text-content-secondary">
            Likely to recommend
        </h3>
        <p className="mt-2 flex items-baseline gap-2">
            <span className={figureClass("display")}>
                {summary.average?.toFixed(1) ?? "–"}
            </span>
            <span className="text-label text-content-muted">out of 5</span>
        </p>
        <p className="mt-auto pt-3 text-label text-content-muted">
            {formatCount(summary.people)}{" "}
            {plural(summary.people, "person", "people")}, each by their latest
            score
        </p>
    </section>
);

const Scores = ({ scores }: { scores: number[] }) => {
    const peak = Math.max(1, ...scores);
    return (
        <section aria-label="Scores" className={cardClass()}>
            <h3 className="text-label text-content-secondary">Scores</h3>
            <ol className="mt-3 flex flex-col gap-2">
                {[5, 4, 3, 2, 1].map((score) => {
                    const n = scores[score - 1] ?? 0;
                    return (
                        <li
                            key={score}
                            className="flex items-center gap-3 font-mono text-label tabular-nums"
                        >
                            <span className="w-3 text-content">{score}</span>
                            <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-sunken">
                                <span
                                    className="block h-full rounded-full bg-brand"
                                    style={{ width: `${(n / peak) * 100}%` }}
                                />
                            </span>
                            <span className="w-8 text-right text-content-muted">
                                <span className="sr-only">given by </span>
                                {formatCount(n)}
                            </span>
                        </li>
                    );
                })}
            </ol>
        </section>
    );
};

const Trend = ({ trend }: { trend: FeedbackSummary["trend"] }) => {
    const say = (i: number) =>
        `${trend[i]!.average.toFixed(1)} on ${formatDate(trend[i]!.at)}`;
    return (
        <section aria-label="Over time" className={cardClass("min-w-0")}>
            <h3 className="text-label text-content-secondary">Over time</h3>
            {trend.length < 2 ? (
                <EmptyNote>
                    It starts once there are two weeks of scores.
                </EmptyNote>
            ) : (
                <LinePlot
                    className="mt-2"
                    label="Average score, by week"
                    series={[
                        {
                            key: "average",
                            label: "Average",
                            values: trend.map((t) => t.average),
                            color: "var(--color-brand)",
                        },
                    ]}
                    describe={say}
                    ceiling={5}
                    height={84}
                    axis={{
                        start: formatDate(trend[0]!.at),
                        end: formatDate(trend.at(-1)!.at),
                    }}
                />
            )}
        </section>
    );
};

const FeedbackRow = ({
    item,
    busy,
    onMark,
}: {
    item: AdminFeedback;
    busy: boolean;
    onMark: () => void;
}) => (
    <li className="flex gap-3 border-b border-subtle px-3 py-4 last:border-b-0 sm:gap-4 sm:px-4">
        <span className="shrink-0 [&>*]:size-9">
            <ProfilePicture
                variant="nav"
                file={item.from.avatarUrl ?? ""}
                accent={item.from.accent}
                username={item.from.username}
                link={false}
            />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
            <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-label text-content-muted">
                    <Link
                        to={`/user/${item.from.username}`}
                        className="text-body-sm font-semibold text-content hover:underline"
                    >
                        {item.from.username}
                    </Link>
                    {item.kind && (
                        <Tag tone={item.kind === "problem" ? "live" : "brand"}>
                            {FEEDBACK_KIND_LABELS[item.kind]}
                        </Tag>
                    )}
                    {item.rating !== null && (
                        <span className="font-mono text-content-secondary tabular-nums">
                            {item.rating}/5
                        </span>
                    )}
                </p>
                {item.message && (
                    <p className="mt-1.5 max-w-[70ch] text-body-sm break-words whitespace-pre-line text-content">
                        {item.message}
                    </p>
                )}
                <p className="mt-1.5 text-label break-words text-content-muted">
                    {relativeTime(item.createdAt)}
                    {item.page && (
                        <>
                            {" "}
                            on{" "}
                            <Link
                                to={item.page}
                                className="font-mono underline-offset-2 hover:text-content hover:underline"
                            >
                                {item.page}
                            </Link>
                        </>
                    )}
                </p>
            </div>
            <Button
                variant="secondary"
                size="sm"
                disabled={busy}
                onClick={onMark}
                aria-label={`Mark ${item.from.username}’s feedback as ${item.readAt ? "unread" : "read"}`}
                className="shrink-0 self-start"
            >
                {item.readAt ? "Mark as unread" : "Mark as read"}
            </Button>
        </div>
    </li>
);

const FeedbackPage = () => {
    const [show, setShow] = useState<FeedbackFilter>("unread");
    const [kind, setKind] = useState<FeedbackKind | "">("");
    const [page, setPage] = useState(1);
    const notify = useNotify();
    const summary = useFeedbackSummary();
    const { data, isPending, isPlaceholderData, isError } = useAdminFeedback({
        show,
        page,
        limit: PER_PAGE,
        ...(kind && { kind }),
    });
    const mark = useMarkFeedback();
    const pagination = usePagination({
        total: data?.meta.total ?? 0,
        perPage: PER_PAGE,
        page,
        onPageChange: setPage,
    });
    const items = data?.data ?? [];

    return (
        <>
            <AdminPageHeader title="Feedback" />
            {summary.data ? (
                <div className="mb-8 grid gap-4 md:grid-cols-2 lg:grid-cols-[14rem_minmax(0,1fr)_minmax(0,1.4fr)]">
                    <Average summary={summary.data} />
                    <Scores scores={summary.data.scores} />
                    <div className="min-w-0 *:h-full md:col-span-2 lg:col-span-1">
                        <Trend trend={summary.data.trend} />
                    </div>
                </div>
            ) : (
                summary.isPending && (
                    <Skeleton className="mb-8 h-44 rounded-lg" />
                )
            )}

            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <SegmentedChoice
                    label="Show"
                    value={show}
                    onChange={(value) => {
                        setShow(value);
                        setPage(1);
                    }}
                    segments={[
                        { value: "unread", label: "To read" },
                        { value: "read", label: "Read" },
                        { value: "all", label: "All" },
                    ]}
                />
                <Dropdown
                    aria-label="Filter by kind"
                    options={[
                        { value: "", label: "Every kind" },
                        ...FEEDBACK_KINDS.map((value) => ({
                            value,
                            label: FEEDBACK_KIND_LABELS[value],
                        })),
                    ]}
                    value={kind}
                    onChange={(value: string) => {
                        setKind(value as FeedbackKind | "");
                        setPage(1);
                    }}
                    className="w-44"
                />
            </div>

            {isPending ? (
                <TextSkeleton lines={6} />
            ) : isError ? (
                <EmptyPlate title="Couldn’t load feedback" />
            ) : items.length === 0 ? (
                <EmptyPlate
                    title={show === "unread" ? "All read" : "None yet"}
                />
            ) : (
                <div
                    className={cn(
                        "transition-opacity",
                        isPlaceholderData && "opacity-60"
                    )}
                >
                    <ul className={cardClass("", { padding: "none" })}>
                        {items.map((item) => (
                            <FeedbackRow
                                key={item.id}
                                item={item}
                                busy={mark.isPending}
                                onMark={() =>
                                    mark.mutate(
                                        { id: item.id, read: !item.readAt },
                                        {
                                            onError: () =>
                                                notify(
                                                    "That didn’t work",
                                                    "error"
                                                ),
                                        }
                                    )
                                }
                            />
                        ))}
                    </ul>
                    {pagination.pageCount > 1 && (
                        <div className="mt-4 flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
                            <PaginationSummary
                                pagination={pagination}
                                className="text-label text-content-muted"
                            />
                            <Pagination pagination={pagination} />
                        </div>
                    )}
                </div>
            )}
        </>
    );
};

export default FeedbackPage;
