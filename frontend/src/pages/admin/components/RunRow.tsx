import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "../../../lib/cn";

/** Many of the same thing as one line, which opens to show each. */
const RunRow = ({
    leading,
    meta,
    trailing,
    children,
    renderItems,
}: {
    leading: ReactNode;
    meta: ReactNode;
    trailing?: ReactNode;
    /** The line itself. */
    children: ReactNode;
    /** Its rows, as list items. Only called once it's open. */
    renderItems: () => ReactNode;
}) => {
    const [open, setOpen] = useState(false);
    const id = useId();
    return (
        <li>
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                aria-controls={id}
                className={cn(
                    "flex w-full cursor-pointer items-center gap-3 rounded-md px-2 py-2.5 text-left lift hover:bg-surface-hover",
                    "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand",
                    open && "bg-surface-hover"
                )}
            >
                {leading}
                <span className="min-w-0 flex-1">
                    <span className="block text-body-sm break-words text-content-secondary">
                        {children}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-label-sm text-content-muted">
                        {meta}
                    </span>
                </span>
                {trailing}
                <ChevronDown
                    size={16}
                    aria-hidden
                    className={cn(
                        "shrink-0 text-content-muted transition-transform",
                        open && "rotate-180"
                    )}
                />
            </button>
            {open && (
                <div id={id} className="py-1 pl-3 sm:pl-6">
                    <ul className="flex flex-col border-l-2 border-subtle pl-1.5 sm:pl-3">
                        {renderItems()}
                    </ul>
                </div>
            )}
        </li>
    );
};

export default RunRow;
