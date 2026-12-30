import { useEffect, useRef, useState } from "react";
import {
    shopTrail,
    type CardThemeKey,
    type Profile,
    type ShopEntry,
} from "@playrates/shared";
import ProfilePicture from "../../../components/ProfilePicture";
import AvatarFrame from "../../../components/progress/AvatarFrame";
import NameText from "../../../components/progress/NameText";
import PlayerCardMock from "../../../components/progress/PlayerCardMock";
import { TokenCoin } from "../../../components/progress/TokenAmount";
import Breadcrumbs from "../../../components/ui/Breadcrumbs";
import { cn } from "../../../lib/cn";
import { formatCount } from "../../../lib/format";
import HeroArt from "../../HomePage/components/HeroArt";
import type { HeroGame } from "../../HomePage/lib/heroArt";
import BuyRow from "./BuyRow";

/** What they have on, tried or their own. */
export interface Outfit {
    frame: string | null | undefined;
    theme: CardThemeKey;
    font: string;
    colour: string;
}

const Avatar = ({
    user,
    frame,
    small = false,
}: {
    user: Profile;
    frame: Outfit["frame"];
    small?: boolean;
}) => (
    <AvatarFrame frame={frame} size={small ? "md" : "xl"}>
        <ProfilePicture
            variant={small ? "friendRow" : "profileHeader"}
            file={user.avatarUrl ?? ""}
            username={user.username}
            accent={user.accent}
            link={false}
        />
    </AvatarFrame>
);

/* As large as it goes on its line, whatever its length: 24 letters at
   most. */
const nameSize = (length: number) =>
    length > 16
        ? "max-sm:text-center max-sm:text-[0.9375rem] max-sm:wrap-anywhere sm:text-section lg:text-[2.25rem]"
        : length > 10
          ? "text-section lg:text-title"
          : "text-[1.625rem] lg:text-[3rem]";

/**
 * You, as other people see you, wearing what you tap: the top of the shop,
 * over your own profile's picture. What you're trying on, and its button,
 * follow you down the page once this has gone.
 */
const FittingRoom = ({
    user,
    level,
    tokens,
    art,
    outfit,
    tryingTheme,
    item,
    hint,
    onBuy,
    onGift,
}: {
    user: Profile;
    level: number;
    tokens: number;
    /** The picture behind, or "waiting" until it's known. */
    art: HeroGame | "waiting";
    outfit: Outfit;
    /** A card theme is among what they're trying. */
    tryingTheme: boolean;
    /** The one tapped last. */
    item: ShopEntry | null;
    /** In the button's place until something's tapped. */
    hint: string;
    onBuy: () => void;
    onGift: () => void;
}) => {
    const row = useRef<HTMLDivElement>(null);
    const [gone, setGone] = useState(false);
    useEffect(() => {
        const el = row.current;
        if (!el || typeof IntersectionObserver === "undefined") return;
        const observer = new IntersectionObserver(
            ([entry]) =>
                setGone(
                    !!entry &&
                        !entry.isIntersecting &&
                        entry.boundingClientRect.top < 200
                ),
            // Under the header, it's as good as gone.
            { rootMargin: "-72px 0px 0px" }
        );
        observer.observe(el);
        return () => observer.disconnect();
    }, []);
    const following = gone && item !== null;

    const waiting = art === "waiting";
    const name = (
        <NameText font={outfit.font} colour={outfit.colour}>
            {user.username}
        </NameText>
    );

    return (
        <>
            <section className="dark flex flex-col text-content lg:min-h-[448px]">
                <HeroArt
                    // White words over any picture, so always on the dark.
                    game={waiting ? undefined : { ...art, artTone: "dark" }}
                    titled
                    waiting={waiting}
                    className="h-[625px] lg:h-[700px]"
                />
                <div className="flex items-end justify-between gap-4 [--content-muted:var(--content)] [--content-secondary:var(--content)]">
                    <div>
                        <Breadcrumbs trail={shopTrail()} className="mb-2" />
                        <h1 className="font-display text-title">Shop</h1>
                    </div>
                    <p
                        className="flex items-center gap-2 font-mono text-2xl leading-none font-bold tabular-nums sm:text-3xl"
                        aria-label={`${formatCount(tokens)} tokens`}
                    >
                        <TokenCoin className="size-6 sm:size-7" />
                        <span aria-hidden>{formatCount(tokens)}</span>
                    </p>
                </div>

                <div
                    className={cn(
                        "mt-auto grid min-h-[220px] items-end gap-x-5 gap-y-5 pt-9 lg:min-h-0 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:gap-x-9 lg:pt-8",
                        tryingTheme && "grid-cols-[minmax(0,1fr)_auto]"
                    )}
                >
                    <div className="flex min-w-0 flex-col items-center gap-4 pb-2 lg:pb-0">
                        <span className="max-sm:[zoom:1.3]">
                            <Avatar user={user} frame={outfit.frame} />
                        </span>
                        <span
                            className={cn(
                                "flex min-h-8 max-w-full items-center font-display leading-tight font-semibold sm:whitespace-nowrap lg:hidden",
                                nameSize(user.username.length)
                            )}
                        >
                            {name}
                        </span>
                    </div>
                    <div className="order-1 col-span-full min-w-0 lg:order-none lg:col-span-1">
                        <p
                            className={cn(
                                "hidden font-display leading-[1.1] font-semibold break-words lg:block",
                                nameSize(user.username.length)
                            )}
                        >
                            {name}
                        </p>
                        <div
                            ref={row}
                            className="flex min-h-12 items-center max-lg:justify-center lg:mt-5"
                        >
                            {item ? (
                                <BuyRow
                                    item={item}
                                    tokens={tokens}
                                    onBuy={onBuy}
                                    onGift={onGift}
                                />
                            ) : (
                                <p className="text-body text-content-secondary">
                                    {hint}
                                </p>
                            )}
                        </div>
                    </div>
                    {/* Only while a theme is on: it's a picture they share,
                        not something they're wearing. */}
                    {tryingTheme && (
                        <PlayerCardMock
                            theme={outfit.theme}
                            username={user.username}
                            avatarUrl={user.avatarUrl}
                            level={level}
                            className="w-[168px] rounded-lg shadow-lifted transition-[opacity,translate] duration-240 motion-reduce:transition-none lg:w-[264px] starting:translate-y-3 starting:opacity-0"
                        />
                    )}
                </div>
            </section>

            {/* Further down, on the tab bar: a tap there would change
                something out of sight. */}
            <div
                aria-hidden={!following}
                inert={!following}
                className={cn(
                    "fixed inset-x-0 bottom-[calc(var(--spacing-tabbar)+env(safe-area-inset-bottom))] z-30 border-t border-subtle bg-surface/92 backdrop-blur-lg transition-transform duration-200 motion-reduce:transition-none lg:bottom-0",
                    following
                        ? "translate-y-0"
                        : "translate-y-[calc(100%+var(--spacing-tabbar)+env(safe-area-inset-bottom))]"
                )}
            >
                {following && (
                    <div className="mx-auto flex w-full max-w-[1240px] items-center gap-4 px-5 py-3 sm:px-8 lg:px-12">
                        <Avatar user={user} frame={outfit.frame} small />
                        <span className="hidden min-w-0 flex-1 truncate font-display text-section sm:block">
                            {name}
                        </span>
                        <BuyRow
                            item={item}
                            tokens={tokens}
                            onBuy={onBuy}
                            onGift={onGift}
                            className="min-w-0 flex-1 sm:w-auto sm:flex-none"
                        />
                    </div>
                )}
            </div>
        </>
    );
};

export default FittingRoom;
