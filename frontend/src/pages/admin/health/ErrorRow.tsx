import { useState } from "react";
import { AppWindow } from "lucide-react";
import type { ClientErrorEntry, ServerErrorEntry } from "@playrates/shared";
import { cardClass } from "../../../components/ui/cardClass";
import { plateClass } from "../../../components/ui/plateClass";
import { cn } from "../../../lib/cn";
import { formatCountOf, relativeTime } from "../../../lib/format";
import RunRow from "../components/RunRow";
import { gather, runCount, type Gathered } from "../lib/gather";

export type ErrorEntry = ServerErrorEntry | ClientErrorEntry;

const title = (entry: ErrorEntry) =>
    "status" in entry ? `${entry.method} ${entry.path}` : entry.path;

/** The status it failed with, or that it was in someone's browser. */
const Mark = ({ entry }: { entry: ErrorEntry }) => (
    <span className="w-9 shrink-0 self-start pt-px font-mono text-body-sm font-semibold text-danger">
        {"status" in entry ? (
            entry.status
        ) : (
            <AppWindow size={16} aria-label="In the browser" />
        )}
    </span>
);

export const ErrorRow = ({ entry }: { entry: ErrorEntry }) => {
    const [open, setOpen] = useState(false);
    const server = "status" in entry;
    return (
        <li>
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                className={cn(
                    "flex w-full cursor-pointer items-start gap-3 rounded-md px-2 py-2.5 text-left lift hover:bg-surface-hover",
                    "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand",
                    open && "bg-surface-hover"
                )}
            >
                <Mark entry={entry} />
                <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-label text-content">
                        {title(entry)}
                    </span>
                    <span className="mt-1 block text-label-sm break-words text-content-muted">
                        {entry.message} · {relativeTime(entry.createdAt)}
                    </span>
                </span>
            </button>
            {open && (
                <div className="pb-2 pl-2 sm:pl-14">
                    <div
                        className={plateClass(
                            "pressed",
                            "shallow",
                            "flex flex-col gap-2 px-3.5 py-3 text-body-sm"
                        )}
                    >
                        <p className="text-label text-content-muted">
                            {new Date(entry.createdAt).toLocaleString("en-GB", {
                                dateStyle: "medium",
                                timeStyle: "medium",
                            })}
                            {server && entry.requestId && (
                                <>
                                    {" "}
                                    · request{" "}
                                    <span className="font-mono">
                                        {entry.requestId}
                                    </span>
                                </>
                            )}
                            {!server && entry.build && (
                                <>
                                    {" "}
                                    · build{" "}
                                    <span className="font-mono">
                                        {entry.build}
                                    </span>
                                </>
                            )}
                            {entry.username && (
                                <> · signed in as {entry.username}</>
                            )}
                        </p>
                        {!server && entry.userAgent && (
                            <p className="font-mono text-label-sm break-words text-content-muted">
                                {entry.userAgent}
                            </p>
                        )}
                        {entry.stack ? (
                            <pre className="max-h-72 overflow-auto font-mono text-label-sm leading-relaxed whitespace-pre text-content-secondary">
                                {entry.stack}
                            </pre>
                        ) : (
                            <p className="text-content-muted">
                                No stack came with it.
                            </p>
                        )}
                    </div>
                </div>
            )}
        </li>
    );
};

/** The page or request without which game or person it was about, as one
 *  fault breaks for all of them: "/game/…". */
const place = (entry: ErrorEntry) =>
    title(entry).replace(/\/(\d+|[0-9a-f]{8}-[0-9a-f-]{27})(?=\/|$)/g, "/…");

/** The same thing breaking again: the same words from the same request, or
 *  anywhere in the browser. */
const runKey = (entry: ErrorEntry) =>
    "status" in entry
        ? `${entry.status}|${place(entry)}|${entry.message}`
        : entry.message;

const ErrorRun = ({ run }: { run: Gathered<ErrorEntry> }) => {
    const first = run.items[0]!;
    if (run.items.length === 1) return <ErrorRow entry={first} />;
    const count = (values: string[]) => new Set(values).size;
    const places = count(run.items.map(place));
    const people = count(run.items.flatMap((entry) => entry.username ?? []));
    return (
        <RunRow
            leading={<Mark entry={first} />}
            meta={
                <span className="break-words">
                    {first.message} ·{" "}
                    {people > 0 && <>{formatCountOf(people, "member")} · </>}
                    last {relativeTime(first.createdAt)}
                </span>
            }
            trailing={
                <span className="shrink-0 font-mono text-label text-content tabular-nums">
                    ×{runCount(run)}
                </span>
            }
            renderItems={() =>
                run.items.map((entry) => (
                    <ErrorRow key={entry.id} entry={entry} />
                ))
            }
        >
            <span className="block truncate font-mono text-label text-content">
                {places > 1
                    ? formatCountOf(places, "page")
                    : count(run.items.map(title)) > 1
                      ? place(first)
                      : title(first)}
            </span>
        </RunRow>
    );
};

export const ErrorList = ({
    entries,
    hasMore = false,
    limit,
}: {
    entries: ErrorEntry[];
    /** Older ones than these are still to load. */
    hasMore?: boolean;
    /** Show only the first few rows. */
    limit?: number;
}) => (
    <ul
        className={cardClass("flex flex-col px-1.5 py-1.5 sm:px-2", {
            padding: "none",
        })}
    >
        {gather(entries, (e) => e.createdAt, runKey, hasMore)
            .slice(0, limit)
            .map((run) => (
                <ErrorRun key={run.items[0]!.id} run={run} />
            ))}
    </ul>
);
