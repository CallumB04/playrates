import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import type { AdminRange } from "@playrates/shared";
import { cardClass } from "../../../components/ui/cardClass";
import { EmptyNote } from "../../../components/ui/EmptyPlate";
import { Skeleton } from "../../../components/ui/Skeleton";
import { useAdminOnboarding } from "../../../hooks/queries/useAdmin";
import { cn } from "../../../lib/cn";
import { RANGE_LABELS } from "../lib/adminFormat";
import { onboardingPoints } from "../lib/journeyPoints";
import JourneyPlot from "../onboarding/JourneyPlot";

/** Everyone's way through onboarding, as its own page draws it. */
const OnboardingCard = ({ range }: { range: AdminRange }) => {
    const { data, isPending, isPlaceholderData } = useAdminOnboarding(range);
    const joined =
        data?.results.find((r) => r.answer === "everyone")?.joined ?? 0;
    const steps = data?.journeys.everyone;
    return (
        <section
            className={cardClass(
                cn(
                    "flex flex-col gap-4 transition-opacity sm:gap-2",
                    isPlaceholderData && "opacity-60"
                )
            )}
        >
            <h3 className="text-label">
                <Link
                    to="/admin/onboarding"
                    className="relative flex items-center justify-between gap-3 rounded-xs text-content-secondary lift before:absolute before:-inset-x-2 before:-inset-y-3 before:content-[''] hover:text-content focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
                >
                    Onboarding
                    <ChevronRight
                        size={16}
                        aria-hidden
                        className="shrink-0 text-content-muted"
                    />
                </Link>
            </h3>
            {isPending ? (
                <Skeleton className="h-42 rounded-sm" />
            ) : !data ? (
                <EmptyNote>This didn’t load. Health says why.</EmptyNote>
            ) : joined === 0 || !steps ? (
                <EmptyNote>
                    No one joined in the last {RANGE_LABELS[range]}.
                </EmptyNote>
            ) : (
                <JourneyPlot
                    brief
                    points={onboardingPoints(steps)}
                    joined={joined}
                />
            )}
        </section>
    );
};

export default OnboardingCard;
