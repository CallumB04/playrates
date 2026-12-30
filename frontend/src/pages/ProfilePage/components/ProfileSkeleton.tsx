import { Skeleton } from "../../../components/ui/Skeleton";
import { cn } from "../../../lib/cn";
import HeroArt from "../../HomePage/components/HeroArt";
import { PROFILE_ART, PROFILE_TOP } from "../lib/profileTop";

/** The top of a profile before anything is known about it: the same height
 *  on the same dark, so nothing moves when it lands. */
const ProfileSkeleton = () => (
    <div
        role="status"
        aria-label="Loading"
        className={cn("dark flex flex-col pb-2", PROFILE_TOP)}
    >
        <HeroArt game={undefined} waiting className={PROFILE_ART} />
        <div className="flex items-center gap-4 lg:gap-8">
            <Skeleton className="size-20 rounded-full lg:size-32" />
            <Skeleton className="h-9 w-44 rounded-sm lg:h-12 lg:w-72" />
        </div>
    </div>
);

export default ProfileSkeleton;
