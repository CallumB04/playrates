import { useState } from "react";
import type { AdminGameRequest, GameRequestStatus } from "@playrates/shared";
import { cardClass } from "../../../components/ui/cardClass";
import Button from "../../../components/ui/Button";
import SegmentedChoice from "../../../components/ui/SegmentedChoice";
import Tag from "../../../components/ui/Tag";
import { EmptyNote } from "../../../components/ui/EmptyPlate";
import { TextSkeleton } from "../../../components/ui/Skeleton";
import Pagination from "../../../components/ui/Pagination";
import { usePagination } from "../../../hooks/usePagination";
import {
    useAdminGameRequests,
    useResolveGameRequest,
} from "../../../hooks/queries/useGameRequests";
import { useNotify } from "../../../contexts/NotificationContext";
import { cn } from "../../../lib/cn";
import { relativeTime } from "../../../lib/format";
import SectionHeader from "../components/SectionHeader";

const PER_PAGE = 20;

const RequestRow = ({
    request,
    busy,
    onResolve,
}: {
    request: AdminGameRequest;
    busy: boolean;
    onResolve: (status: "added" | "dismissed") => void;
}) => (
    <li className="flex flex-col gap-2 border-b border-subtle px-3 py-3.5 last:border-b-0 sm:flex-row sm:items-start sm:justify-between sm:gap-6 sm:px-4">
        <div className="flex min-w-0 flex-col gap-1">
            <p className="flex flex-wrap items-center gap-2">
                <span className="font-medium break-words text-content">
                    {request.title}
                </span>
                {request.askedCount > 1 && (
                    <Tag tone="brand">{request.askedCount} asking</Tag>
                )}
            </p>
            <p className="text-label text-content-muted">
                {request.requester ?? "A deleted account"} ·{" "}
                {relativeTime(request.createdAt)}
            </p>
            {request.note && (
                <p className="max-w-[70ch] text-body-sm break-words text-content-secondary">
                    &ldquo;{request.note}&rdquo;
                </p>
            )}
        </div>
        {request.status === "open" && (
            <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex">
                <Button
                    variant="secondary"
                    size="sm"
                    disabled={busy}
                    onClick={() => onResolve("added")}
                    aria-label={`Mark ${request.title} as added`}
                >
                    Added
                </Button>
                <Button
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    onClick={() => onResolve("dismissed")}
                    aria-label={`Dismiss the request for ${request.title}`}
                >
                    Dismiss
                </Button>
            </div>
        )}
    </li>
);

/** Games people asked for when the library didn't have them. */
const GameRequestsPanel = () => {
    const [status, setStatus] = useState<GameRequestStatus>("open");
    const [page, setPage] = useState(1);
    const notify = useNotify();
    const { data, isPending, isPlaceholderData } = useAdminGameRequests(
        status,
        page
    );
    const resolve = useResolveGameRequest();
    const pagination = usePagination({
        total: data?.meta.total ?? 0,
        perPage: PER_PAGE,
        page,
        onPageChange: setPage,
    });
    const requests = data?.data ?? [];

    return (
        <section>
            <SectionHeader
                title="Asked for"
                trailing={
                    <SegmentedChoice
                        label="Show"
                        value={status}
                        onChange={(value) => {
                            setStatus(value);
                            setPage(1);
                        }}
                        segments={[
                            { value: "open", label: "Open" },
                            { value: "added", label: "Added" },
                            { value: "dismissed", label: "Dismissed" },
                        ]}
                    />
                }
            />
            {isPending ? (
                <TextSkeleton lines={4} />
            ) : requests.length === 0 ? (
                <EmptyNote>
                    {status === "open"
                        ? "Nobody is waiting on a game."
                        : "None yet."}
                </EmptyNote>
            ) : (
                <div
                    className={cn(
                        "transition-opacity",
                        isPlaceholderData && "opacity-60"
                    )}
                >
                    <ul className={cardClass("", { padding: "none" })}>
                        {requests.map((request) => (
                            <RequestRow
                                key={request.id}
                                request={request}
                                busy={resolve.isPending}
                                onResolve={(next) =>
                                    resolve.mutate(
                                        {
                                            id: request.id,
                                            input: { status: next },
                                        },
                                        {
                                            onSuccess: () =>
                                                notify(
                                                    next === "added"
                                                        ? `${request.title} marked as added`
                                                        : "Request dismissed",
                                                    "success"
                                                ),
                                        }
                                    )
                                }
                            />
                        ))}
                    </ul>
                    {pagination.pageCount > 1 && (
                        <div className="mt-4 flex justify-center sm:justify-end">
                            <Pagination pagination={pagination} />
                        </div>
                    )}
                </div>
            )}
        </section>
    );
};

export default GameRequestsPanel;
