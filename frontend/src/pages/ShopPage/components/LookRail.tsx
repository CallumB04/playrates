import type { CSSProperties } from "react";
import type { ShopEntry } from "@playrates/shared";
import { ItemThumb } from "../../../components/shop/ItemPreview";
import { GROUP_LABELS } from "../../../components/shop/shopItems";
import { cn } from "../../../lib/cn";
import type { LookGroup } from "../lib/tryOn";
import ItemPrice from "./ItemPrice";

/** Room for the picture, the same for each of a kind so names line up. */
const PICTURE: Record<LookGroup, string> = {
    frame: "h-[4.5rem]",
    theme: "h-[6.5rem]",
    font: "h-12",
    colour: "h-12",
};

/** One kind of look, each on you: a row that scrolls on a phone, and all of
 *  them at once from lg. A tap tries one on. */
const LookRail = ({
    group,
    items,
    picked,
    tokens,
    onTap,
}: {
    group: LookGroup;
    items: ShopEntry[];
    picked: string | undefined;
    tokens: number;
    onTap: (item: ShopEntry) => void;
}) => (
    <section aria-labelledby={`shop-${group}`} className="min-w-0">
        <h2
            id={`shop-${group}`}
            className="mb-3 font-display text-section text-content"
        >
            {GROUP_LABELS[group]}
        </h2>
        <ul
            // relative: it holds the prices' sr-only words, which otherwise
            // widen the page past the row's end.
            className="relative -mx-5 flex stagger snap-x scroll-px-5 [scrollbar-width:none] gap-2 overflow-x-auto px-5 sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-[repeat(var(--across),minmax(0,1fr))] lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden"
            style={
                {
                    "--across": Math.max(4, items.length),
                } as CSSProperties
            }
        >
            {items.map((item) => {
                const on = picked === item.item;
                return (
                    <li
                        key={item.item}
                        className={cn(
                            "shrink-0 snap-start lg:w-auto",
                            // A name takes more room than a picture.
                            group === "font" || group === "colour"
                                ? "w-34 sm:w-40"
                                : "w-26 sm:w-32"
                        )}
                    >
                        <button
                            type="button"
                            aria-pressed={on}
                            onClick={() => onTap(item)}
                            className={cn(
                                "flex w-full cursor-pointer flex-col items-center gap-1.5 rounded-lg px-1 pt-4 pb-3 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand",
                                on
                                    ? "bg-brand-subtle ring-2 ring-brand ring-inset"
                                    : "hover:bg-surface-hover"
                            )}
                        >
                            <span
                                aria-hidden
                                className={cn(
                                    "mb-1.5 grid w-full place-items-center",
                                    PICTURE[group]
                                )}
                            >
                                <ItemThumb item={item} />
                            </span>
                            <span className="text-body-sm font-medium text-content">
                                {item.label}
                            </span>
                            <ItemPrice item={item} tokens={tokens} />
                        </button>
                    </li>
                );
            })}
        </ul>
    </section>
);

export default LookRail;
