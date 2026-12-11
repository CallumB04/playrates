import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import type { TrendingThread } from "@playrates/shared";
import { EmptyNote } from "../../../components/ui/EmptyPlate";
import { TextSkeleton } from "../../../components/ui/Skeleton";
import TrendingList from "../../../components/community/TrendingList";

/** The three busiest community threads of the fortnight, or of all time
 *  when the fortnight is quiet. */
const CommunityTrending = ({
    threads,
    isLoading,
}: {
    threads: TrendingThread[];
    isLoading: boolean;
}) => (
    <section>
        <header className="mb-4 flex items-baseline justify-between gap-4">
            <h2 className="font-display text-section text-content">
                Trending in community
            </h2>
            <Link
                to="/community"
                className="relative inline-flex shrink-0 items-center gap-0.5 text-label font-medium text-brand-text before:absolute before:-inset-3 before:content-[''] hover:underline"
            >
                See all
                <ChevronRight size={14} aria-hidden />
            </Link>
        </header>

        {isLoading ? (
            <TextSkeleton lines={3} />
        ) : threads.length === 0 ? (
            <EmptyNote>
                Nothing here yet.{" "}
                <Link to="/community" className="text-brand-text hover:underline">
                    Start a thread
                </Link>{" "}
                in the community.
            </EmptyNote>
        ) : (
            <TrendingList threads={threads} />
        )}
    </section>
);

export default CommunityTrending;
