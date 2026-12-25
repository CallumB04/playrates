import { DATABASE_WARN_AT, type AdminDatabaseSize } from "@playrates/shared";
import { cardClass } from "../../../components/ui/cardClass";
import { figureClass } from "../../../components/ui/figureClass";
import Meter from "../components/Meter";
import SectionHeader from "../components/SectionHeader";
import { bucketDate, megabytes } from "../lib/adminFormat";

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

/** How full the database is, how fast it's filling, and when it will be. */
const DatabaseSize = ({ size }: { size: AdminDatabaseSize }) => {
    const share = size.bytes / size.limit;
    const [warning, danger] = DATABASE_WARN_AT;
    return (
        <section>
            <SectionHeader title="Database size" />
            <div className={cardClass("flex flex-col gap-4")}>
                <p className="flex flex-wrap items-baseline gap-x-2.5">
                    <span className={figureClass("lg")}>
                        {megabytes(size.bytes)}
                    </span>
                    <span className="text-label text-content-muted">
                        of {megabytes(size.limit)}, {Math.floor(share * 100)}%
                        full
                    </span>
                </p>
                <Meter
                    used={size.bytes}
                    total={size.limit}
                    label={`${megabytes(size.bytes)} of ${megabytes(size.limit)} used`}
                    tone={
                        share >= danger
                            ? "danger"
                            : share >= warning
                              ? "warning"
                              : "ok"
                    }
                />
                <p className="text-body-sm text-content-secondary">
                    {pace(size)}
                </p>
            </div>
        </section>
    );
};

export default DatabaseSize;
