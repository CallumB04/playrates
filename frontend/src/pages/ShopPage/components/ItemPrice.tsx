import { Check } from "lucide-react";
import type { ShopEntry } from "@playrates/shared";
import { TokenCoin } from "../../../components/progress/TokenAmount";
import { useWear } from "../../../components/shop/useWear";
import { cn } from "../../../lib/cn";
import { formatCount } from "../../../lib/format";

/** What an item costs, quieter when it's too dear, or that it's had. */
const ItemPrice = ({ item, tokens }: { item: ShopEntry; tokens: number }) => {
    const { wearing } = useWear();
    if (item.owned >= item.maxOwned) {
        return (
            <span className="inline-flex h-5 shrink-0 items-center gap-1 text-label text-content-secondary">
                <Check size={14} className="text-action" aria-hidden />
                {item.maxOwned > 1
                    ? "Full"
                    : wearing(item.item)
                      ? "Active"
                      : "Owned"}
            </span>
        );
    }
    return (
        <span
            className={cn(
                "inline-flex h-5 shrink-0 items-center gap-1.5 font-mono text-label font-bold tabular-nums",
                item.price > tokens ? "text-content-muted" : "text-content"
            )}
        >
            <TokenCoin className="size-4" />
            {formatCount(item.price)}
            <span className="sr-only">tokens</span>
        </span>
    );
};

export default ItemPrice;
