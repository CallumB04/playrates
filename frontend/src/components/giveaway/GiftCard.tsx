import { SiSteam } from "@icons-pack/react-simple-icons";
import { pounds } from "@playrates/shared";
import { cn } from "../../lib/cn";

/** A prize, as the card you'd hold. */
const GiftCard = ({
    amount,
    flat = false,
    banner = false,
    className,
}: {
    amount: number;
    /** Small, on a colour: no shadow under it. */
    flat?: boolean;
    /** On a phone, the top of the panel it's in rather than a card on it. */
    banner?: boolean;
    className?: string;
}) => (
    <div
        role="img"
        aria-label={`${pounds(amount)} Steam gift card`}
        className={cn("@container", className)}
    >
        <div
            className={cn(
                "relative isolate flex aspect-[1.6/1] flex-col justify-between overflow-hidden rounded-[6cqw] bg-[#16202d] p-[8cqw] text-white ring-1 ring-white/12",
                !flat && "shadow-[0_14px_34px_rgb(0_0_0/0.35)]",
                banner &&
                    "max-sm:aspect-[2.3/1] max-sm:rounded-none max-sm:p-4 max-sm:shadow-none max-sm:ring-0"
            )}
        >
            <SiSteam
                aria-hidden
                className="absolute -right-[14cqw] -bottom-[16cqw] -z-10 size-[72cqw] text-white/7"
            />
            <span
                className={cn(
                    "flex items-center gap-[4cqw] font-display text-[8.5cqw] leading-none font-semibold",
                    banner && "max-sm:gap-[3cqw] max-sm:text-[6.5cqw]"
                )}
            >
                <SiSteam
                    aria-hidden
                    className={cn(
                        "size-[13cqw]",
                        banner && "max-sm:size-[10cqw]"
                    )}
                />
                Gift card
            </span>
            <span
                className={cn(
                    "cap-box font-display text-[27cqw] leading-none font-semibold tracking-tight",
                    banner && "max-sm:text-[21cqw]"
                )}
            >
                {pounds(amount)}
            </span>
        </div>
    </div>
);

export default GiftCard;
