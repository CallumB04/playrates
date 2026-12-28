import { MessageSquare } from "lucide-react";
import { cn } from "../../../lib/cn";
import { formatMessageCount, plural } from "../../../lib/format";

const MessageCount = ({
    count,
    className,
}: {
    count: number;
    className?: string;
}) => (
    <span
        role="img"
        aria-label={`${count} ${plural(count, "message")}`}
        className={cn(
            "inline-flex shrink-0 items-center gap-1.5 font-mono text-body-sm tabular-nums",
            className ?? "text-content-secondary"
        )}
    >
        <MessageSquare size={15} aria-hidden />
        {formatMessageCount(count)}
    </span>
);

export default MessageCount;
