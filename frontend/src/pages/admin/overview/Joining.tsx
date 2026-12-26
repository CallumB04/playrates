import type { AdminRange } from "@playrates/shared";
import { cardClass } from "../../../components/ui/cardClass";
import { figureClass } from "../../../components/ui/figureClass";
import { EmptyNote } from "../../../components/ui/EmptyPlate";
import { Skeleton } from "../../../components/ui/Skeleton";
import { useAdminWelcome } from "../../../hooks/queries/useAdmin";
import { cn } from "../../../lib/cn";
import { formatCount, formatDate } from "../../../lib/format";
import SectionHeader from "../components/SectionHeader";
import { RANGE_LABELS } from "../lib/adminFormat";
import JourneyPlot from "./JourneyPlot";

const Total = ({ label, value }: { label: string; value: number }) => (
    <div className="flex flex-col-reverse">
        <dt className="mt-1.5 text-label text-content-muted">{label}</dt>
        <dd className={figureClass("lg")}>{formatCount(value)}</dd>
    </div>
);

/** How far the people who join get, from signing up to a first game. Who is
 *  where is on Users. */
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
                    className={cardClass(
                        cn(
                            "flex flex-col gap-6 transition-opacity",
                            isPlaceholderData && "opacity-60"
                        )
                    )}
                >
                    <dl className="flex flex-wrap gap-x-10 gap-y-4">
                        <Total label="Signed up" value={data.joined} />
                        <Total
                            label="Logged a first game"
                            value={data.logged}
                        />
                    </dl>
                    <JourneyPlot steps={data.steps} joined={data.joined} />
                </div>
            )}
        </section>
    );
};

export default Joining;
