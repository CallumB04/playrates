import { useState, type ReactNode } from "react";
import type { AdminOnboarding, AdminRange } from "@playrates/shared";
import { EmptyNote } from "../../../components/ui/EmptyPlate";
import ShowMoreToggle from "../../../components/ui/ShowMoreToggle";
import { Skeleton } from "../../../components/ui/Skeleton";
import { useAdminOnboarding } from "../../../hooks/queries/useAdmin";
import { cn } from "../../../lib/cn";
import AdminPageHeader from "../components/AdminPageHeader";
import PeriodChoice from "../components/PeriodChoice";
import { RANGE_LABELS } from "../lib/adminFormat";
import { useAdminRange } from "../lib/useAdminRange";
import Around from "./Around";
import Choices from "./Choices";
import Joining from "./Joining";
import Journey from "./Journey";
import Results from "./Results";

const joinedIn = (data: AdminOnboarding) =>
    data.results.find((r) => r.answer === "everyone")?.joined ?? 0;

/** What's looked at once in a while: a line until it's opened. */
const Folded = ({
    label,
    children,
}: {
    label: string;
    children: ReactNode;
}) => {
    const [open, setOpen] = useState(false);
    return (
        <div className="flex flex-col gap-4">
            <ShowMoreToggle
                open={open}
                onToggle={() => setOpen((was) => !was)}
                moreLabel={label}
                className="self-start"
            />
            {open && children}
        </div>
    );
};

const Figures = ({
    data,
    range,
}: {
    data: AdminOnboarding;
    range: AdminRange;
}) => {
    const joined = joinedIn(data);
    if (joined === 0) {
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
            <Choices data={data} joined={joined} />
            <Journey data={data} />
            <Results results={data.results} />
        </>
    );
};

/** What new members come for, how far each route takes them, and whether
 *  it worked. One person's way through is on Users. */
const OnboardingPage = () => {
    const [range, setRange] = useAdminRange();
    const { data, isPending, isPlaceholderData } = useAdminOnboarding(range);

    return (
        <>
            <AdminPageHeader
                title="Onboarding"
                actions={<PeriodChoice value={range} onChange={setRange} />}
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
                <div className="flex flex-col gap-4">
                    {data && joinedIn(data) > 0 && (
                        <Folded label="Imports and devices">
                            <Around data={data} />
                        </Folded>
                    )}
                    <Folded label="The old welcome">
                        <Joining range={range} />
                    </Folded>
                </div>
            </div>
        </>
    );
};

export default OnboardingPage;
