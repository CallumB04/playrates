import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
    CARD_THEMES,
    FRAMES,
    NAME_COLOURS,
    NAME_FONTS,
    NO_FRAME,
    type CardThemeKey,
    type FrameKey,
    type NameColourKey,
    type NameFontKey,
    type Progress,
    type ShopEntry,
} from "@playrates/shared";
import ProfilePicture from "../../../components/ProfilePicture";
import AvatarFrame from "../../../components/progress/AvatarFrame";
import NameText from "../../../components/progress/NameText";
import PlayerCardMock from "../../../components/progress/PlayerCardMock";
import ItemSheet from "../../../components/shop/ItemSheet";
import Panel from "../../../components/ui/Panel";
import { useAuth } from "../../../contexts/AuthContext";
import { useNotify } from "../../../contexts/NotificationContext";
import { useSetStyle, useShop } from "../../../hooks/queries/useProgress";
import { memberMessage } from "../../../lib/errorMessage";
import { lockAndPrice, saleOf, type LookOption } from "../lib/lookOption";
import LookTile from "./LookTile";

const LookSection = ({
    id,
    title,
    note,
    children,
}: {
    /** For a gift's notification to link straight here. */
    id?: string;
    title: string;
    note?: string;
    children: ReactNode;
}) => (
    <section id={id} className="scroll-mt-24">
        <h3 className="font-display text-[16px] font-semibold text-content">
            {title}
        </h3>
        {note && <p className="text-label-sm text-content-muted">{note}</p>}
        <div className="mt-2">{children}</div>
    </section>
);

const Look = ({ data }: { data: Progress }) => {
    const notify = useNotify();
    const { user } = useAuth();
    const { data: shop } = useShop();
    const setStyle = useSetStyle();
    const [open, setOpen] = useState<ShopEntry | null>(null);
    if (!user) return null;

    const wear = (style: Parameters<typeof setStyle.mutate>[0]) =>
        setStyle.mutate(style, {
            onError: (error) =>
                notify(memberMessage(error, "Couldn’t change that"), "error"),
        });
    /** How a choice's tile reads and what pressing it does: wear it if it's
     *  yours, or open it in the shop's popup if it's for sale. */
    const tile = (
        option: LookOption,
        unlocked: boolean,
        style: Parameters<typeof wear>[0]
    ) => {
        const forSale = saleOf(option, shop?.items);
        const { lock, price } = lockAndPrice(option, unlocked, forSale);
        return {
            label: option.label,
            lock,
            price,
            disabled: !!lock || setStyle.isPending,
            onClick: () => {
                if (unlocked) wear(style);
                else if (forSale) setOpen(forSale);
            },
        };
    };
    const { look } = data;

    const avatar = (
        <ProfilePicture
            variant="friendRow"
            file={user.avatarUrl ?? ""}
            username={user.username}
            accent={user.accent}
            link={false}
        />
    );

    return (
        <Panel
            title="Your look"
            trailing={
                <Link
                    to="/shop"
                    className="relative text-label font-medium text-brand-text before:absolute before:-inset-x-2 before:-inset-y-3.5 before:content-[''] hover:underline"
                >
                    Shop
                </Link>
            }
            bodyClassName="flex flex-col gap-5 p-4"
        >
            <LookSection id="frame" title="Frame">
                <ul className="grid grid-cols-4 gap-1 sm:grid-cols-7">
                    <li>
                        <LookTile
                            label="None"
                            on={look.frameChoice === NO_FRAME}
                            disabled={setStyle.isPending}
                            onClick={() => wear({ frame: NO_FRAME })}
                        >
                            {avatar}
                        </LookTile>
                    </li>
                    {FRAMES.map((f) => {
                        const unlocked = look.frames.includes(
                            f.key as FrameKey
                        );
                        return (
                            <li key={f.key}>
                                <LookTile
                                    {...tile(f, unlocked, {
                                        frame: f.key as FrameKey,
                                    })}
                                    on={
                                        look.frameChoice !== NO_FRAME &&
                                        data.frame === f.key
                                    }
                                >
                                    <AvatarFrame frame={f.key} size="md">
                                        {avatar}
                                    </AvatarFrame>
                                </LookTile>
                            </li>
                        );
                    })}
                </ul>
            </LookSection>

            <LookSection id="name" title="Username">
                <p className="mb-3 truncate rounded-md bg-surface-sunken/60 px-3 py-3 text-center font-display text-title font-semibold text-content">
                    <NameText font={look.nameFont} colour={look.nameColour}>
                        {user.username}
                    </NameText>
                </p>
                <p className="mb-1 text-label-sm text-content-muted">Font</p>
                <ul className="grid grid-cols-4 gap-1 sm:grid-cols-8">
                    {NAME_FONTS.map((f) => {
                        const unlocked = look.fonts.includes(f.key);
                        return (
                            <li key={f.key}>
                                <LookTile
                                    {...tile(f, unlocked, {
                                        nameFont: f.key as NameFontKey,
                                    })}
                                    on={look.nameFont === f.key}
                                >
                                    <span className="grid h-9 place-items-center text-[20px] text-content">
                                        <NameText font={f.key}>Aa</NameText>
                                    </span>
                                </LookTile>
                            </li>
                        );
                    })}
                </ul>
                <p className="mt-3 mb-1 text-label-sm text-content-muted">
                    Colour
                </p>
                <ul className="grid grid-cols-5 gap-1 sm:grid-cols-9">
                    {NAME_COLOURS.map((c) => {
                        const unlocked = look.colours.includes(c.key);
                        return (
                            <li key={c.key}>
                                <LookTile
                                    {...tile(c, unlocked, {
                                        nameColour: c.key as NameColourKey,
                                    })}
                                    on={look.nameColour === c.key}
                                >
                                    <span className="grid h-9 place-items-center font-display text-[20px] font-bold text-content">
                                        <NameText colour={c.key}>Aa</NameText>
                                    </span>
                                </LookTile>
                            </li>
                        );
                    })}
                </ul>
            </LookSection>

            <LookSection
                id="theme"
                title="Card theme"
                note="The colours of the pictures you share: your invites, your level-ups and your Gaming 25."
            >
                <ul className="grid grid-cols-3 gap-1 sm:grid-cols-6">
                    {CARD_THEMES.map((t) => {
                        const unlocked = look.themes.includes(
                            t.key as CardThemeKey
                        );
                        return (
                            <li key={t.key}>
                                <LookTile
                                    {...tile(t, unlocked, {
                                        cardTheme: t.key as CardThemeKey,
                                    })}
                                    on={look.cardTheme === t.key}
                                >
                                    <PlayerCardMock
                                        theme={t.key as CardThemeKey}
                                        username={user.username}
                                        avatarUrl={user.avatarUrl}
                                        level={data.level.level}
                                        size="thumb"
                                        className="w-14"
                                    />
                                </LookTile>
                            </li>
                        );
                    })}
                </ul>
            </LookSection>

            {open && (
                <ItemSheet
                    item={shop?.items.find((i) => i.item === open.item) ?? open}
                    onClose={() => setOpen(null)}
                />
            )}
        </Panel>
    );
};

export default Look;
