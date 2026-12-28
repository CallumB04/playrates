import { useEffect, useMemo, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import type { ShopEntry, ShopKind } from "@playrates/shared";
import LoadFailed from "../../components/ui/LoadFailed";
import { Skeleton } from "../../components/ui/Skeleton";
import ItemSheet from "../../components/shop/ItemSheet";
import { lookOf } from "../../components/shop/shopItems";
import TabRow, { TabLabel, TabRowButton } from "../../components/ui/TabRow";
import SignUpPlate from "../../components/SignUpPlate";
import { useAuth } from "../../contexts/AuthContext";
import { useUserFavourites } from "../../hooks/queries/useFavourites";
import { useUserShelf } from "../../hooks/queries/useGameLogs";
import { useProgress, useShop } from "../../hooks/queries/useProgress";
import { usePageMeta } from "../../hooks/usePageMeta";
import { HORIZON } from "../HomePage/lib/heroArt";
import { profileArt } from "../ProfilePage/lib/profileArt";
import FittingRoom, { type Outfit } from "./components/FittingRoom";
import ItemTiles from "./components/ItemTiles";
import LookRail from "./components/LookRail";
import { LOOK_GROUPS, NOTHING_ON, tap } from "./lib/tryOn";

const TABS = [
    { key: "looks", label: "Looks", kinds: ["cosmetic", "name"] },
    { key: "reaction", label: "Reactions", kinds: ["reaction"] },
    { key: "slot", label: "Slots", kinds: ["slot"] },
    { key: "helper", label: "Other", kinds: ["helper"] },
] as const satisfies { key: string; label: string; kinds: ShopKind[] }[];
type Tab = (typeof TABS)[number]["key"];

/** Over the items, where the tab's own name isn't enough. */
const TITLES: Record<Exclude<Tab, "looks">, string> = {
    reaction: "Reactions",
    slot: "Room on your profile",
    helper: "Streak",
};

/** The tab a link's hash names: /shop#reaction, or an older link's
 *  /shop#name. */
const tabIn = (hash: string): Tab | undefined =>
    TABS.find(({ kinds }) =>
        (kinds as readonly string[]).includes(hash.slice(1))
    )?.key;

/** Your own picture, as at the top of your profile, and a few of your
 *  covers for what holds games. */
const useOwnGames = () => {
    const { user } = useAuth();
    const username = user?.username ?? "";
    const favourites = useUserFavourites(username);
    const shelf = useUserShelf(username, undefined, { limit: 24 }, !!username);
    return useMemo(() => {
        const games = [
            ...(favourites.data ?? []),
            ...(shelf.data?.data ?? []).flatMap((entry) => entry.game ?? []),
        ];
        const waiting = favourites.isPending || shelf.isPending;
        return {
            art:
                waiting && !user?.background
                    ? ("waiting" as const)
                    : (profileArt(
                          user?.background ?? null,
                          games,
                          !!user?.showSexualContent
                      ) ?? HORIZON),
            covers: [...new Set(games.map((g) => g.coverUrl))].slice(0, 3),
        };
    }, [
        user,
        favourites.data,
        favourites.isPending,
        shelf.data,
        shelf.isPending,
    ]);
};

/** Where tokens are spent: looks, tried on before they're bought, room on
 *  your profile, and the rest. */
const ShopPage = () => {
    const { user, isLoading } = useAuth();
    const { data: shop, isError, refetch } = useShop();
    const { data: progress } = useProgress();
    const { art, covers } = useOwnGames();
    const { hash } = useLocation();
    const [tab, setTab] = useState<Tab>(() => tabIn(hash) ?? "looks");
    // A link followed while already here moves to its section too.
    useEffect(() => {
        const linked = tabIn(hash);
        if (linked) setTab(linked);
    }, [hash]);
    const [trying, setTrying] = useState(NOTHING_ON);
    const [open, setOpen] = useState<{ item: string; gift?: boolean } | null>(
        null
    );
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
    if (!shop || !user) return <ShopSkeleton />;

    const find = (item: string | null | undefined) =>
        shop.items.find((i) => i.item === item);
    const look = (item: string | undefined) => (item ? lookOf(item) : null);
    const frame = look(trying.on.frame);
    const theme = look(trying.on.theme);
    const font = look(trying.on.font);
    const colour = look(trying.on.colour);
    const outfit: Outfit = {
        frame: frame?.kind === "frame" ? frame.frame : (progress ?? user).frame,
        theme:
            theme?.kind === "theme"
                ? theme.theme
                : (progress?.look.cardTheme ?? "default"),
        font: font?.kind === "font" ? font.font : (user.nameFont ?? "default"),
        colour:
            colour?.kind === "colour"
                ? colour.colour
                : (user.nameColour ?? "default"),
    };

    const { kinds } = TABS.find((t) => t.key === tab)!;
    const items = shop.items.filter((i) =>
        (kinds as readonly ShopKind[]).includes(i.kind)
    );
    // Fresh from the shop, so it shows what you own now.
    const last = find(trying.last) ?? null;
    const sheet: ShopEntry | undefined = find(open?.item ?? linked);

    return (
        <div className="flex flex-col gap-14 lg:gap-10">
            {/* The tabs stand on the picture's foot, so they're dark with
                it. */}
            <div className="flex flex-col gap-5 lg:gap-7">
                <FittingRoom
                    user={user}
                    level={progress?.level.level ?? user.level}
                    tokens={shop.tokens}
                    art={art}
                    outfit={outfit}
                    item={last}
                    hint={
                        tab === "looks"
                            ? "Pick anything to try it on"
                            : "Pick one to see where it goes"
                    }
                    onBuy={() => last && setOpen({ item: last.item })}
                    onGift={() =>
                        last && setOpen({ item: last.item, gift: true })
                    }
                />
                <TabRow label="Shop sections" active={tab} className="dark">
                    {TABS.map(({ key, label }) => (
                        <TabRowButton
                            key={key}
                            active={key === tab}
                            onClick={() => setTab(key)}
                        >
                            <TabLabel>{label}</TabLabel>
                        </TabRowButton>
                    ))}
                </TabRow>
            </div>

            {tab === "looks" ? (
                <div className="grid gap-9 lg:grid-cols-2 lg:gap-x-12 lg:gap-y-11">
                    {LOOK_GROUPS.map((group) => (
                        <LookRail
                            key={group}
                            group={group}
                            items={items.filter((i) => i.group === group)}
                            picked={trying.on[group]}
                            tokens={shop.tokens}
                            onTap={(item) => setTrying((was) => tap(was, item))}
                        />
                    ))}
                </div>
            ) : (
                <ItemTiles
                    key={tab}
                    title={TITLES[tab]}
                    items={items}
                    tokens={shop.tokens}
                    covers={covers}
                    onOpen={(item) => setOpen({ item: item.item })}
                />
            )}

            {sheet && (
                <ItemSheet
                    item={sheet}
                    gift={open?.gift}
                    onClose={() => {
                        setOpen(null);
                        if (linked) setParams({}, { replace: true });
                    }}
                />
            )}
        </div>
    );
};

const ShopSkeleton = () => (
    <div aria-busy className="flex flex-col gap-10">
        <div className="flex min-h-[380px] items-end justify-between gap-6 lg:min-h-[448px]">
            <Skeleton className="size-26 rounded-full! lg:size-40" />
            <Skeleton className="aspect-4/5 w-36 rounded-md! lg:w-60" />
        </div>
        <Skeleton className="h-64 rounded-lg" />
    </div>
);

export default ShopPage;
