import { Skeleton } from "../../../components/ui/Skeleton";
import HeroArt from "../../HomePage/components/HeroArt";

/** The top of a profile before anything is known about it: the same height
 *  on the same dark, so nothing moves when it lands. */
const ProfileSkeleton = () => (
    <div
        role="status"
        aria-label="Loading"
        className="dark flex min-h-[352px] flex-col justify-end pb-2 lg:min-h-[424px]"
    >
        <HeroArt game={undefined} waiting />
        <div className="flex items-center gap-4 lg:gap-8">
            <Skeleton className="size-20 rounded-full lg:size-32" />
            <Skeleton className="h-9 w-44 rounded-sm lg:h-12 lg:w-72" />
        </div>
    </div>
);

export default ProfileSkeleton;
