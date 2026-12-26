import { cn } from "../../lib/cn";
import { Skeleton } from "../ui/Skeleton";
import { gameCount } from "./pickCopy";

/** How many games something brings to the draw, red when it's none. */
const GameCount = ({
    count,
    className,
}: {
    /** Not known yet when missing. */
    count: number | undefined;
    className?: string;
}) =>
    count === undefined ? (
        <Skeleton className={cn("h-[1lh] w-14", className)} />
    ) : (
        <span
            className={cn(
                "block tabular-nums",
                count === 0 ? "font-medium text-danger" : "text-content-muted",
                className
            )}
        >
            {gameCount(count)}
        </span>
    );

export default GameCount;
