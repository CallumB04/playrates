import { Navigate, useLocation } from "react-router-dom";
import { InviteCard } from "../../components/progress/Invite";
import { Skeleton } from "../../components/ui/Skeleton";
import { useAuth } from "../../contexts/AuthContext";
import { useProgress } from "../../hooks/queries/useProgress";
import { usePageMeta } from "../../hooks/usePageMeta";
import { useScrollToHash } from "../../hooks/useScrollToHash";
import FriendsLeaderboard from "./components/FriendsLeaderboard";
import Look from "./components/Look";
import ProgressHeader from "./components/ProgressHeader";
import Streak from "./components/Streak";
import Tasks from "./components/Tasks";

/** Your progress in one place: level, tasks, streak, friends, and how you
 *  look. */
const ProgressPage = () => {
    const { user, isLoading: authLoading } = useAuth();
    const { data } = useProgress();
    const { hash } = useLocation();
    usePageMeta({ title: "Your progress", noindex: true });
    useScrollToHash();

    // Reactions moved to the shop; emails already sent still link here.
    if (hash === "#reaction") return <Navigate to="/shop#reaction" replace />;
    if (!authLoading && !user) return <Navigate to="/" replace />;
    if (!data || !user) {
        return (
            <div className="flex flex-col gap-6">
                <Skeleton className="h-40 rounded-lg" />
                <Skeleton className="h-72 rounded-lg" />
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-6 lg:gap-8">
            <ProgressHeader data={data} />
            {/* One column on a phone, in the order of what brings you back:
                tasks, streak and friends before the long list of looks. The
                columns dissolve there so their cards can be ordered. */}
            <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-6">
                <div className="flex min-w-0 flex-col gap-4 max-lg:contents lg:gap-6">
                    <Tasks data={data} />
                    <div className="min-w-0 max-lg:order-last">
                        <Look data={data} />
                    </div>
                </div>
                <aside className="flex min-w-0 flex-col gap-4 max-lg:contents lg:gap-6">
                    <div id="streak" className="scroll-mt-24">
                        <Streak data={data} />
                    </div>
                    <FriendsLeaderboard />
                    <div id="invite" className="scroll-mt-24">
                        <InviteCard />
                    </div>
                </aside>
            </div>
        </div>
    );
};

export default ProgressPage;
