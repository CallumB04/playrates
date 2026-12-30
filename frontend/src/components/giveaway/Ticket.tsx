import { cn } from "../../lib/cn";
import { formatCount } from "../../lib/format";
import BrandPattern from "../ui/BrandPattern";

/* Bitten out where it tears, 74% of the way across. */
const CUT =
    "radial-gradient(circle var(--n) at 74% 0, transparent 98%, #000) top/100% 51% no-repeat, radial-gradient(circle var(--n) at 74% 100%, transparent 98%, #000) bottom/100% 51% no-repeat";

/** A gold ticket with how many you have on it. Sized by its box: everything
 *  in it is in cqw. */
const Ticket = ({
    count,
    stub,
    small = false,
    className,
}: {
    count: number;
    /** On the part that tears off: whose it is. */
    stub?: string;
    /** An inch or so across: the word has to be read at that size. */
    small?: boolean;
    className?: string;
}) => (
    <div className={cn("@container", className)}>
        <div
            className="relative isolate flex aspect-[2.3/1] overflow-hidden rounded-[4cqw] text-(--ink-950) [--n:4cqw]"
            style={{ mask: CUT, WebkitMask: CUT }}
        >
            <span aria-hidden className="absolute inset-0 -z-10">
                <BrandPattern
                    lit="none"
                    cell={92}
                    className="brand-ground-gold [--mark-deep:#fbc12a]! [--mark-light:#ffd04a]!"
                />
            </span>
            <p
                className={cn(
                    "flex w-[74%] items-center justify-center font-display leading-none font-semibold",
                    small ? "gap-[6cqw]" : "gap-[3.5cqw]"
                )}
            >
                <span
                    className="cap-box tracking-[-0.05em] tabular-nums"
                    // Four figures still fit beside the word.
                    style={{
                        fontSize: `${Math.min(28, 62 / String(count).length)}cqw`,
                    }}
                >
                    {formatCount(count)}
                </span>
                <span className={small ? "text-[15cqw]" : "text-[8cqw]"}>
                    {count === 1 ? "ticket" : "tickets"}
                </span>
            </p>
            <span
                aria-hidden
                className="absolute inset-y-[12%] left-[74%] border-l-[0.7cqw] border-dashed border-(--ink-950)/35"
            />
            <span aria-hidden className="grid flex-1 place-items-center">
                {stub && (
                    <span className="max-w-[34cqw] -rotate-90 truncate font-display text-[5cqw] font-semibold whitespace-nowrap">
                        {stub}
                    </span>
                )}
            </span>
        </div>
    </div>
);

export default Ticket;
