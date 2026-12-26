import {
    DATABASE_WARN_AT,
    type AdminDatabaseSize,
    type AdminDatabaseTable,
} from "@playrates/shared";
import { cardClass } from "../../../components/ui/cardClass";
import { figureClass } from "../../../components/ui/figureClass";
import { TextSkeleton } from "../../../components/ui/Skeleton";
import { useDatabaseTables } from "../../../hooks/queries/useAdmin";
import { formatCountOf } from "../../../lib/format";
import LinePlot from "../components/LinePlot";
import Meter from "../components/Meter";
import SectionHeader from "../components/SectionHeader";
import { bucketDate, bucketLabel, megabytes, share } from "../lib/adminFormat";

/** How the database has been growing, in a sentence. */
const pace = ({ perDay, fullOn, bytes, limit }: AdminDatabaseSize): string => {
    if (bytes >= limit) return "It’s over its limit.";
    if (perDay === null)
        return "How fast it’s growing shows once there’s a week to go by.";
    // Under a tenth of a megabyte a day is standing still.
    if (perDay < 100_000) return "It isn’t growing.";
    return `Growing ${megabytes(perDay)} a day${
        fullOn
            ? `, so full around ${bucketDate(fullOn)}.`
            : ", so years from full."
    }`;
};

/** Each day's size, with today's as it is now. */
const Growth = ({ size }: { size: AdminDatabaseSize }) => {
    const today = new Date().toISOString().slice(0, 10);
    const days = [
        ...size.days.filter((d) => d.day < today),
        { day: today, bytes: size.bytes },
    ];
    if (days.length < 2) return null;
    const read = (i: number) => {
        const { day, bytes } = days[i]!;
        const since = bytes - days[0]!.bytes;
        return `${day === today ? "Now" : bucketDate(day)}: ${megabytes(bytes)}${
            i > 0 && since > 0
                ? `, ${megabytes(since)} more than on ${bucketLabel(days[0]!.day, "day")}`
                : ""
        }`;
    };
    return (
        <LinePlot
            label="Database size by day"
            series={[
                {
                    key: "size",
                    label: "Size",
                    values: days.map((d) => d.bytes),
                    color: "var(--color-brand)",
                },
            ]}
            describe={read}
            height={140}
            axis={{ start: bucketLabel(days[0]!.day, "day"), end: "Now" }}
        />
    );
};

/** "game_log_systems" as "Game log systems". */
const tableName = (name: string) => {
    const words = name.replaceAll("_", " ").replace(/\bxp\b/, "XP");
    return words.charAt(0).toUpperCase() + words.slice(1);
};

const TableRow = ({
    name,
    bytes,
    total,
    biggest,
    note,
}: {
    name: string;
    bytes: number;
    total: number;
    biggest: number;
    note?: string;
}) => (
    <li className="flex flex-col gap-1.5 py-2.5">
        <span className="flex items-baseline justify-between gap-4">
            <span className="min-w-0 truncate text-body-sm font-medium text-content">
                {name}
                {note && (
                    <span className="ml-2 text-label-sm font-normal text-content-muted">
                        {note}
                    </span>
                )}
            </span>
            <span className="shrink-0 font-mono text-label-sm text-content-muted">
                <span className="text-content">{megabytes(bytes)}</span>{" "}
                {share(bytes, total)}
            </span>
        </span>
        <span
            aria-hidden
            className="h-1.5 overflow-hidden rounded-full bg-surface-sunken"
        >
            <span
                className="block h-full rounded-full bg-brand"
                style={{ width: `${Math.min(100, (bytes / biggest) * 100)}%` }}
            />
        </span>
    </li>
);

const Tables = ({
    tables,
    total,
}: {
    tables: AdminDatabaseTable[];
    total: number;
}) => {
    const rest = total - tables.reduce((sum, t) => sum + t.bytes, 0);
    const biggest = Math.max(tables[0]?.bytes ?? 1, rest);
    return (
        <ul className="grid gap-x-10 lg:grid-flow-col lg:grid-cols-2 lg:grid-rows-4">
            {tables.map((t) => (
                <TableRow
                    key={t.name}
                    name={tableName(t.name)}
                    bytes={t.bytes}
                    total={total}
                    biggest={biggest}
                    // The database's own estimate: -1 before it has one.
                    note={
                        t.rows > 0
                            ? formatCountOf(Math.round(t.rows), "row")
                            : undefined
                    }
                />
            ))}
            {rest > 0 && (
                <TableRow
                    name="Everything else"
                    bytes={rest}
                    total={total}
                    biggest={biggest}
                />
            )}
        </ul>
    );
};

/** How full the database is, how fast it's filling, when it will be, and
 *  what's filling it. */
const DatabaseSize = ({ size }: { size: AdminDatabaseSize }) => {
    const tables = useDatabaseTables();
    const full = size.bytes / size.limit;
    const [warning, danger] = DATABASE_WARN_AT;
    return (
        <section>
            <SectionHeader
                title="Database size"
                note="Measured as you open this, and kept every day"
            />
            <div className={cardClass("flex flex-col gap-4")}>
                <p className="flex flex-wrap items-baseline gap-x-2.5">
                    <span className={figureClass("lg")}>
                        {megabytes(size.bytes)}
                    </span>
                    <span className="text-label text-content-muted">
                        of {megabytes(size.limit)}, {Math.floor(full * 100)}%
                        full
                    </span>
                </p>
                <Meter
                    used={size.bytes}
                    total={size.limit}
                    label={`${megabytes(size.bytes)} of ${megabytes(size.limit)} used`}
                    tone={
                        full >= danger
                            ? "danger"
                            : full >= warning
                              ? "warning"
                              : "ok"
                    }
                />
                <p className="text-body-sm text-content-secondary">
                    {pace(size)}
                </p>
                <Growth size={size} />
                {!tables.isError && (
                    <div className="mt-2">
                        <h3 className="mb-1 text-body-sm font-semibold text-content">
                            What’s taking up the space
                        </h3>
                        {tables.data ? (
                            <Tables tables={tables.data} total={size.bytes} />
                        ) : (
                            <TextSkeleton lines={4} />
                        )}
                    </div>
                )}
            </div>
        </section>
    );
};

export default DatabaseSize;
