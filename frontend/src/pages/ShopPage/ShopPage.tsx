import { useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { Check } from "lucide-react";
import {
    SHOP_GROUPS,
    SHOP_KINDS,
    shopTrail,
    type ShopEntry,
    type ShopKind,
} from "@playrates/shared";
import PageHeader from "../../components/ui/PageHeader";
import SegmentedChoice from "../../components/ui/SegmentedChoice";
import { cardClass } from "../../components/ui/cardClass";
import LoadFailed from "../../components/ui/LoadFailed";
import { Skeleton } from "../../components/ui/Skeleton";
import { TokenCoin } from "../../components/progress/TokenAmount";
import ItemSheet from "../../components/shop/ItemSheet";
import { useWear } from "../../components/shop/useWear";
import { ItemThumb } from "../../components/shop/ItemPreview";
import { GROUP_LABELS, KIND_LABELS } from "../../components/shop/shopItems";
import TabRow, { TabLabel, TabRowButton } from "../../components/ui/TabRow";
import SignUpPlate from "../../components/SignUpPlate";
import { useAuth } from "../../contexts/AuthContext";
import { useShop } from "../../hooks/queries/useProgress";
import { usePageMeta } from "../../hooks/usePageMeta";
import { formatCount } from "../../lib/format";
import { cn } from "../../lib/cn";

/** The section a link's hash names: /shop#reaction. */
const kindIn = (hash: string) => SHOP_KINDS.find((k) => hash === `#${k}`);

/** Where tokens are spent: looks, room on your profile, and the rest. */
const ShopPage = () => {
    const { user, isLoading } = useAuth();
    const { data: shop, isError, refetch } = useShop();
    const { hash } = useLocation();
    const [kind, setKind] = useState<ShopKind>(
        () => kindIn(hash) ?? "cosmetic"
    );
    // A link followed while already here moves to its section too.
    useEffect(() => {
        const linked = kindIn(hash);
        if (linked) setKind(linked);
    }, [hash]);
    const [open, setOpen] = useState<ShopEntry | null>(null);
    // `?item=` opens one item, for a page that sends you here for it: out of
    // pin slots, say. It leaves the URL as the popup closes.
    const [params, setParams] = useSearchParams();
    const linked = params.get("item");
    usePageMeta({ title: "Shop", noindex: true });

    if (!isLoading && !user) {
        return (
            <SignUpPlate
                title="Sign up to use the shop"
                body="Spend the tokens you earn on frames, themes, reactions and more."
            />
        );
    }
    if (user && !shop && isError) {
        return (
            <LoadFailed
                title="The shop didn’t load"
                onRetry={() => void refetch()}
            />
        );
    }
    if (!shop || !user) {
        return (
            <div className="flex flex-col gap-6">
                <Skeleton className="h-20 rounded-lg" />
                <Skeleton className="h-96 rounded-lg" />
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-5 lg:gap-6">
            <PageHeader
                title="Shop"
                trail={shopTrail()}
                actions={
                    <span
                        className="inline-flex items-center gap-2 font-mono text-2xl leading-none font-bold text-content tabular-nums sm:text-3xl"
                        aria-label={`${formatCount(shop.tokens)} tokens`}
                    >
                        <TokenCoin className="size-6 sm:size-7" />
                        <span aria-hidden>{formatCount(shop.tokens)}</span>
                    </span>
                }
            />

            {/* Five sections don't fit a phone's width: the profile's
                row of tabs there, scrolling, and the switch from sm up. */}
            <TabRow label="Shop sections" active={kind} className="sm:hidden">
                {SHOP_KINDS.map((k) => (
                    <TabRowButton
                        key={k}
                        active={k === kind}
                        onClick={() => setKind(k)}
                    >
                        <TabLabel>{KIND_LABELS[k]}</TabLabel>
                    </TabRowButton>
                ))}
            </TabRow>
            <div className="hidden sm:block">
                <SegmentedChoice
                    label="Shop sections"
                    segments={SHOP_KINDS.map((k) => ({
                        value: k,
                        label: KIND_LABELS[k],
                    }))}
                    value={kind}
                    onChange={setKind}
                    fill
                    className="max-w-xl"
                />
            </div>

            <div className="flex flex-col gap-8">
                {SHOP_GROUPS.map((group) => {
                    const items = shop.items.filter(
                        (i) => i.kind === kind && i.group === group
                    );
                    if (items.length === 0) return null;
                    return (
                        <section key={group} aria-labelledby={`shop-${group}`}>
                            <h2
                                id={`shop-${group}`}
                                className="mb-3 font-display text-section text-content"
                            >
                                {GROUP_LABELS[group]}
                            </h2>
                            {/* Three across unless that leaves a row short that four would fill. */}
                            <ul
                                className={cn(
                                    "grid stagger grid-cols-2 gap-3 sm:gap-4",
                                    items.length % 4 === 0
                                        ? "lg:grid-cols-4"
                                        : "lg:grid-cols-3"
                                )}
                            >
                                {items.map((item) => (
                                    <li key={item.item}>
                                        <ShopTile
                                            item={item}
                                            tokens={shop.tokens}
                                            onOpen={() => setOpen(item)}
                                        />
                                    </li>
                                ))}
                            </ul>
                        </section>
                    );
                })}
            </div>

            {(open ?? shop.items.find((i) => i.item === linked)) && (
                <ItemSheet
                    // Fresh from the shop, so it shows what you own now.
                    item={
                        shop.items.find(
                            (i) => i.item === (open?.item ?? linked)
                        ) ?? open!
                    }
                    onClose={() => {
                        setOpen(null);
                        if (linked) setParams({}, { replace: true });
                    }}
                />
            )}
        </div>
    );
};

/** An item as a picture and a price. Everything else is in its popup. */
const ShopTile = ({
    item,
    tokens,
    onOpen,
}: {
    item: ShopEntry;
    tokens: number;
    onOpen: () => void;
}) => {
    const { wearing } = useWear();
    const owned = item.maxOwned === 1 && item.owned > 0;
    const full = item.owned >= item.maxOwned;
    const worn = owned && wearing(item.item);
    return (
        <button
            type="button"
            onClick={onOpen}
            className={cardClass(
                cn(
                    "group flex w-full cursor-pointer flex-col overflow-hidden text-left lift active:scale-[0.98]",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                    !worn && "hover:border-strong"
                ),
                { padding: "none", tone: worn ? "accent" : "default" }
            )}
        >
            {/* Drawn for a small tile, so scaled up to fill this one. */}
            <span className="grid h-34 place-items-center overflow-hidden bg-surface-sunken/60 *:scale-115 sm:h-52 sm:*:scale-145">
                <ItemThumb item={item} />
            </span>
            <span className="flex items-center justify-between gap-2 px-3 py-2.5">
                <span className="min-w-0 truncate text-body-sm font-medium text-content">
                    {item.label}
                </span>
                {owned || full ? (
                    <span className="inline-flex shrink-0 items-center gap-1 text-label-sm text-content-muted">
                        <Check size={13} className="text-action" aria-hidden />
                        {worn ? "Active" : owned ? "Owned" : "Full"}
                    </span>
                ) : (
                    <span
                        className={cn(
                            "inline-flex shrink-0 items-center gap-1 font-mono text-label font-bold tabular-nums",
                            item.price > tokens
                                ? "text-content-muted"
                                : "text-content"
                        )}
                    >
                        <TokenCoin className="size-3.5" />
                        {formatCount(item.price)}
                    </span>
                )}
            </span>
        </button>
    );
};

export default ShopPage;
