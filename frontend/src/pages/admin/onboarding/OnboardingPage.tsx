import { useState } from "react";
import type { AdminOnboarding, AdminRange } from "@playrates/shared";
import SegmentedChoice from "../../../components/ui/SegmentedChoice";
import { EmptyNote } from "../../../components/ui/EmptyPlate";
import ShowMoreToggle from "../../../components/ui/ShowMoreToggle";
import { Skeleton } from "../../../components/ui/Skeleton";
import { useAdminOnboarding } from "../../../hooks/queries/useAdmin";
import { cn } from "../../../lib/cn";
import AdminPageHeader from "../components/AdminPageHeader";
import { RANGE_CHOICES, RANGE_LABELS } from "../lib/adminFormat";
import Around from "./Around";
import Choices from "./Choices";
import Joining from "./Joining";
import Journey from "./Journey";
import Results from "./Results";

const Figures = ({
    data,
    range,
}: {
    data: AdminOnboarding;
    range: AdminRange;
}) => {
    const everyone = data.results.find((r) => r.answer === "everyone");
    if (!everyone?.joined) {
        return (
            <EmptyNote>
                {data.since
                    ? `No one joined in the last ${RANGE_LABELS[range]}.`
                    : "Nothing yet. This starts with the next person to join."}
            </EmptyNote>
        );
    }
    return (
        <>
            <Choices data={data} joined={everyone.joined} />
            <Journey data={data} />
            <Results results={data.results} />
            <Around data={data} finished={everyone.finished} />
        </>
    );
};

/** What new members come for, how far each route takes them, and whether
 *  it worked. One person's way through is on Users. */
const OnboardingPage = () => {
    const [range, setRange] = useState<AdminRange>("30d");
    const [old, setOld] = useState(false);
    const { data, isPending, isPlaceholderData } = useAdminOnboarding(range);

    return (
        <>
            <AdminPageHeader
                title="Onboarding"
                actions={
                    <SegmentedChoice
                        label="Period"
                        value={range}
                        onChange={setRange}
                        segments={RANGE_CHOICES}
                    />
                }
            />
            <div
                className={cn(
                    "flex flex-col gap-10 transition-opacity",
                    isPlaceholderData && "opacity-60"
                )}
            >
                {isPending ? (
                    <div className="flex flex-col gap-10" aria-busy="true">
                        <Skeleton className="h-48 rounded-lg" />
                        <Skeleton className="h-80 rounded-lg" />
                    </div>
                ) : !data ? (
                    <EmptyNote>This didn’t load. Health says why.</EmptyNote>
                ) : (
                    <Figures data={data} range={range} />
                )}
                <ShowMoreToggle
                    open={old}
                    onToggle={() => setOld((was) => !was)}
                    moreLabel="The old welcome"
                    className="self-start"
                />
                {old && <Joining range={range} />}
            </div>
        </>
    );
};

export default OnboardingPage;
