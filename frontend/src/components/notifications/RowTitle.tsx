import { useContext, type ReactNode, type Ref } from "react";
import { cn } from "../../lib/cn";
import { relativeTime } from "../../lib/format";
import { RowTime } from "./contentParts";

/** What a row is about, and when under it: together as tall as the mark
 *  they're beside. */
const RowTitle = ({
    ref,
    className,
    children,
}: {
    ref?: Ref<HTMLParagraphElement>;
    className?: string;
    children: ReactNode;
}) => {
    const at = useContext(RowTime);
    return (
        <div className="min-h-(--mark) pr-7 pl-12">
            <p
                ref={ref}
                className={cn(
                    "text-body-sm leading-5 font-medium text-content",
                    className
                )}
            >
                {children}
            </p>
            {at && (
                <time
                    dateTime={at}
                    className="block text-label-sm leading-4 font-normal text-content-muted"
                >
                    {relativeTime(at)}
                </time>
            )}
        </div>
    );
};

export default RowTitle;
