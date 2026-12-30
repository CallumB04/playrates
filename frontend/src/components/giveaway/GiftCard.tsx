import { SiSteam } from "@icons-pack/react-simple-icons";
import { pounds } from "@playrates/shared";
import { cn } from "../../lib/cn";

/** A prize, as the card you'd hold. */
const GiftCard = ({
    amount,
    flat = false,
    className,
}: {
    amount: number;
    /** Small, on a colour: no shadow under it. */
    flat?: boolean;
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
                !flat && "shadow-[0_14px_34px_rgb(0_0_0/0.35)]"
            )}
        >
            <SiSteam
                aria-hidden
                className="absolute -right-[14cqw] -bottom-[16cqw] -z-10 size-[72cqw] text-white/7"
            />
            <span className="flex items-center gap-[4cqw] font-display text-[8.5cqw] leading-none font-semibold">
                <SiSteam aria-hidden className="size-[13cqw]" />
                Gift card
            </span>
            <span className="cap-box font-display text-[27cqw] leading-none font-semibold tracking-tight">
                {pounds(amount)}
            </span>
        </div>
    </div>
);

export default GiftCard;
