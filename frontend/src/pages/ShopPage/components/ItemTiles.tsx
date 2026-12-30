import type { ReactNode } from "react";
import { Plus, ShieldCheck } from "lucide-react";
import {
    BADGES,
    type BadgeDef,
    type Metal,
    type ShopEntry,
} from "@playrates/shared";
import GameCover from "../../../components/game/GameCover";
import BadgeMedal from "../../../components/progress/BadgeMedal";
import ReactionIcon from "../../../components/progress/ReactionIcon";
import { Pips } from "../../../components/shop/ItemPreview";
import {
    DESCRIPTIONS,
    itemReactions,
    lookOf,
} from "../../../components/shop/shopItems";
import { cn } from "../../../lib/cn";
import ItemPrice from "./ItemPrice";

const MEDALS = (BADGES as readonly BadgeDef[])
    .filter((b) => !b.secret)
    .slice(0, 2);

/** The room it buys, beside what's in it already. */
const Room = ({ className }: { className: string }) => (
    <span
        className={cn(
            "grid shrink-0 place-items-center border-2 border-dashed border-brand bg-brand-subtle text-brand-text",
            className
        )}
    >
        <Plus size={20} aria-hidden />
    </span>
);

const COVER = "aspect-3/4 w-11 shrink-0 rounded-xs shadow-cover sm:w-14";

/** An item where it's used, with the member's own covers in it. */
const Face = ({
    item,
    covers,
}: {
    item: ShopEntry;
    covers: (string | null)[];
}): ReactNode => {
    const look = lookOf(item.item);
    switch (look.kind) {
        case "reactions":
            return (
                <ReactionIcon
                    reaction={itemReactions(look.item)[0]?.key ?? ""}
                    size={60}
                />
            );
        case "showcase_slot":
            return (
                <span className="flex items-center gap-2 sm:gap-3">
                    {MEDALS.map((badge, i) => (
                        <BadgeMedal
                            key={badge.key}
                            badge={badge}
                            metal={(4 - i) as Metal}
                            size="md"
                        />
                    ))}
                    <Room className="size-11 rounded-full" />
                </span>
            );
        case "list_slot":
            return (
                <span className="flex items-center gap-2 sm:gap-3">
                    <span className="flex -space-x-6 sm:-space-x-7">
                        {[0, 1, 2].map((i) => (
                            <GameCover
                                key={i}
                                coverUrl={covers[i] ?? null}
                                title=""
                                sizes="56px"
                                className={cn(COVER, "ring-1 ring-surface")}
                            />
                        ))}
                    </span>
                    <Room className="aspect-3/4 w-11 rounded-xs sm:w-14" />
                </span>
            );
        case "review_slot":
            return (
                <span className="flex items-center gap-2 sm:gap-3">
                    <GameCover
                        coverUrl={covers[0] ?? null}
                        title=""
                        sizes="56px"
                        className={COVER}
                    />
                    <Room className="aspect-3/4 w-11 rounded-xs sm:w-14" />
                </span>
            );
        default:
            return (
                <ShieldCheck
                    size={60}
                    strokeWidth={1.6}
                    className="text-accent-content"
                    aria-hidden
                />
            );
    }
};

/** What isn't worn: each where it's used, and pressed to see more of it. */
const ItemTiles = ({
    title,
    items,
    tokens,
    covers,
    onOpen,
}: {
    title: string;
    items: ShopEntry[];
    tokens: number;
    covers: (string | null)[];
    onOpen: (item: ShopEntry) => void;
}) => {
    // One alone lies across the page, its words beside it.
    const alone = items.length === 1;
    const reactions = items[0]?.kind === "reaction";
    return (
        <section aria-labelledby="shop-items">
            <h2
                id="shop-items"
                className="mb-4 font-display text-section text-content"
            >
                {title}
            </h2>
            <ul
                className={cn(
                    "grid stagger gap-x-3 gap-y-6 sm:gap-x-5",
                    reactions
                        ? "grid-cols-3 lg:grid-cols-6"
                        : !alone && "sm:grid-cols-3"
                )}
            >
                {items.map((item) => (
                    <li key={item.item} className="min-w-0">
                        <button
                            type="button"
                            onClick={() => onOpen(item)}
                            className={cn(
                                "group block w-full cursor-pointer rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand",
                                alone && "sm:flex sm:items-center sm:gap-8"
                            )}
                        >
                            <span
                                aria-hidden
                                className={cn(
                                    "grid w-full place-items-center overflow-hidden rounded-lg border border-subtle bg-surface-raised lift group-hover:-translate-y-0.5 group-hover:border-strong group-active:scale-[0.98]",
                                    reactions
                                        ? "aspect-square"
                                        : "h-32 sm:h-40",
                                    alone && "sm:w-80 sm:shrink-0"
                                )}
                            >
                                <Face item={item} covers={covers} />
                            </span>
                            <span
                                className={cn(
                                    "mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1",
                                    // Under every name or under none.
                                    reactions &&
                                        "max-sm:flex-col max-sm:items-start",
                                    alone &&
                                        "sm:mt-0 sm:max-w-80 sm:flex-col sm:items-start sm:gap-y-3"
                                )}
                            >
                                <span className="min-w-0">
                                    <span
                                        className={cn(
                                            "block truncate font-semibold text-content",
                                            // Three to a row on a phone.
                                            reactions
                                                ? "text-body-sm sm:text-name"
                                                : "text-name"
                                        )}
                                    >
                                        {item.label}
                                    </span>
                                    {alone && (
                                        <span className="mt-1 block text-body-sm text-content-secondary">
                                            {DESCRIPTIONS[item.item]}
                                        </span>
                                    )}
                                    {item.maxOwned > 1 && (
                                        <span className="mt-2 block">
                                            <Pips item={item} />
                                        </span>
                                    )}
                                </span>
                                <ItemPrice item={item} tokens={tokens} />
                            </span>
                        </button>
                    </li>
                ))}
            </ul>
        </section>
    );
};

export default ItemTiles;
