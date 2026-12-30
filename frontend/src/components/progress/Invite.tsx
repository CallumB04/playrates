import type { ReactNode } from "react";
import { Sparkles, Ticket, UserPlus } from "lucide-react";
import { GIVEAWAY_INVITE, REFERRAL } from "@playrates/shared";
import Button from "../ui/Button";
import { CardHeader } from "../ui/Card";
import { cardClass } from "../ui/cardClass";
import { useTicketOffer } from "../../hooks/queries/useGiveaway";
import { TokenCoin } from "./TokenAmount";
import { useAuth } from "../../contexts/AuthContext";
import { cn } from "../../lib/cn";
import { useInviteFor } from "./useInviteFor";

const useInvite = () => useInviteFor(useAuth().user);

const Reward = ({
    icon,
    children,
}: {
    icon: ReactNode;
    children: ReactNode;
}) => (
    <li className="flex flex-1 flex-col items-center gap-2 text-body-sm font-semibold whitespace-nowrap text-content tabular-nums">
        <span aria-hidden className="grid h-6 place-items-center">
            {icon}
        </span>
        {children}
    </li>
);

/** The side column's invitation, on the progress and community pages: what
 *  a friend is worth to you, at a glance. */
export const InviteCard = ({ className }: { className?: string }) => {
    const { ready, open, sheet } = useInvite();
    const live = useTicketOffer();
    if (!ready) return null;
    return (
        <section className={cardClass(className)}>
            <CardHeader>Invite friends</CardHeader>
            <p className="mt-1.5 text-body-sm text-content-secondary">
                You get this for each one who joins:
            </p>
            <ul className="mt-5 flex">
                {live && (
                    <Reward
                        icon={
                            <Ticket size={24} className="text-accent-content" />
                        }
                    >
                        1 ticket
                    </Reward>
                )}
                <Reward
                    icon={
                        <Sparkles size={22} className="text-accent-content" />
                    }
                >
                    {REFERRAL.inviterXp} XP
                </Reward>
                <Reward icon={<TokenCoin className="size-[22px]" />}>
                    {REFERRAL.inviterTokens} tokens
                </Reward>
            </ul>
            <Button size="touch" onClick={open} className="mt-6 w-full">
                <UserPlus size={17} aria-hidden />
                {live ? GIVEAWAY_INVITE : "Invite friends"}
            </Button>
            {sheet}
        </section>
    );
};

/** A way in where friends come up: link-styled beside other things, or a
 *  button of its own where it's the thing to do, as in an empty list. */
export const InviteButton = ({
    children = "Invite friends",
    variant = "link",
    className,
}: {
    children?: ReactNode;
    variant?: "link" | "button";
    className?: string;
}) => {
    const { ready, open, sheet } = useInvite();
    if (!ready) return null;
    return (
        <>
            {variant === "button" ? (
                <Button onClick={open} className={className}>
                    <UserPlus size={16} aria-hidden />
                    {children}
                </Button>
            ) : (
                <button
                    type="button"
                    onClick={open}
                    className={cn(
                        "relative inline-flex cursor-pointer items-center gap-1.5 text-label font-medium text-brand-text before:absolute before:-inset-2 before:content-[''] hover:underline",
                        className
                    )}
                >
                    <UserPlus size={14} aria-hidden />
                    {children}
                </button>
            )}
            {sheet}
        </>
    );
};
