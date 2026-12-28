import { Gift } from "lucide-react";
import type { ShopEntry } from "@playrates/shared";
import { TokenCoin } from "../../../components/progress/TokenAmount";
import { useWear } from "../../../components/shop/useWear";
import Button from "../../../components/ui/Button";
import { cn } from "../../../lib/cn";
import { formatCount } from "../../../lib/format";

/** What to do with the one just tried on: buy it, put it on if it's yours,
 *  or give it to a friend. */
const BuyRow = ({
    item,
    tokens,
    onBuy,
    onGift,
    className,
}: {
    item: ShopEntry;
    tokens: number;
    onBuy: () => void;
    onGift: () => void;
    className?: string;
}) => {
    const { wearing, wear, pending } = useWear();
    const owned = item.owned >= item.maxOwned;
    const worn = owned && wearing(item.item) === true;
    const short = item.price - tokens;
    return (
        <div className={cn("flex w-full items-center gap-2.5", className)}>
            {owned ? (
                <Button
                    size="lg"
                    variant={worn ? "secondary" : "primary"}
                    disabled={worn || pending}
                    onClick={() => wear(item.item)}
                    className="min-w-0 flex-1 px-3! lg:min-w-60 lg:flex-none"
                >
                    {worn ? `${item.label} is on` : `Use ${item.label}`}
                </Button>
            ) : (
                <Button
                    size="lg"
                    disabled={short > 0}
                    onClick={onBuy}
                    className="min-w-0 flex-1 px-3! lg:min-w-60 lg:flex-none"
                >
                    {/* How far off it is, rather than a Buy that can't be
                        pressed. */}
                    {short > 0 ? (
                        <>
                            <Tokens amount={short} />
                            more for {item.label}
                        </>
                    ) : (
                        <>
                            Buy {item.label}
                            <Tokens amount={item.price} />
                        </>
                    )}
                </Button>
            )}
            {short <= 0 && (
                <Button
                    variant="outline"
                    size="icon"
                    aria-label={`Gift ${item.label}`}
                    title={`Gift ${item.label}`}
                    onClick={onGift}
                    className="sm:size-12!"
                >
                    <Gift size={18} aria-hidden />
                </Button>
            )}
        </div>
    );
};

const Tokens = ({ amount }: { amount: number }) => (
    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
        <TokenCoin className="size-4.5" />
        {formatCount(amount)}
        <span className="sr-only">tokens</span>
    </span>
);

export default BuyRow;
