import { useId, type ReactNode } from "react";
import { GIVEAWAY_INVITE, giftCard, REFERRAL } from "@playrates/shared";
import { Sparkles, Ticket as TicketIcon } from "lucide-react";
import Popup from "../ui/Popup";
import GiveawayGround from "../giveaway/GiveawayGround";
import Ticket from "../giveaway/Ticket";
import { CopyLink, ShareTargets } from "../share/ShareParts";
import { useTicketOffer } from "../../hooks/queries/useGiveaway";
import { TokenCoin } from "./TokenAmount";
import { cn } from "../../lib/cn";
import { inviteUrl } from "./inviteUrl";

const Line = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => (
    <li className="flex items-center gap-3 text-name font-semibold whitespace-nowrap text-content tabular-nums">
        <span aria-hidden className="grid size-6 shrink-0 place-items-center">
            {icon}
        </span>
        {children}
    </li>
);

/**
 * Your invite: what it's worth to you, and the link to send. Only the
 * link: a picture to post is the Player card's, on your profile. The
 * numbers come from the rules, so they can't drift from them, and tickets
 * are in it only while there's a giveaway to win.
 */
const InviteSheet = ({
    username,
    publicProfile = false,
    onClose,
}: {
    username: string;
    publicProfile?: boolean;
    onClose: () => void;
}) => {
    const titleId = useId();
    const url = inviteUrl(username, publicProfile);
    const live = useTicketOffer();

    return (
        <Popup
            onClose={onClose}
            titleId={titleId}
            width="w-full sm:max-w-[480px]"
            hero={
                <div className="dark relative isolate overflow-hidden px-5 pt-9 pb-6 text-white sm:px-7 sm:pt-8 sm:pr-16 sm:pb-7">
                    <GiveawayGround cell={84} />
                    <h2
                        id={titleId}
                        className="font-display text-section leading-tight text-balance sm:text-2xl"
                    >
                        {live ? GIVEAWAY_INVITE : "Invite friends"}
                    </h2>
                    <p className="mt-1.5 text-body-sm text-balance sm:text-body">
                        {live
                            ? `Every ticket is a chance to win a ${giftCard(live.giveaway.drawPrize)}.`
                            : "Send your link to a friend you play with."}
                    </p>
                </div>
            }
        >
            <p className="pt-5 text-body text-content sm:pt-6">
                When a friend joins with your link, you get:
            </p>
            <div className="mt-4 flex items-center justify-between gap-5 rounded-md bg-surface-sunken p-5">
                <ul
                    className={cn(
                        "flex",
                        live ? "flex-col gap-3.5" : "flex-1 justify-around"
                    )}
                >
                    {live && (
                        <Line
                            icon={
                                <TicketIcon
                                    size={22}
                                    className="text-accent-content"
                                />
                            }
                        >
                            1 ticket
                        </Line>
                    )}
                    <Line
                        icon={
                            <Sparkles
                                size={21}
                                className="text-accent-content"
                            />
                        }
                    >
                        {REFERRAL.inviterXp} XP
                    </Line>
                    <Line icon={<TokenCoin className="size-[21px]" />}>
                        {REFERRAL.inviterTokens} tokens
                    </Line>
                </ul>
                {live && (
                    <div aria-hidden className="w-40 sm:w-52">
                        <Ticket count={1} />
                    </div>
                )}
            </div>
            <CopyLink url={url} variant="primary" className="mt-6" />
            <ShareTargets
                url={url}
                text="Track your games with me on PlayRates"
                className="mt-6 sm:pb-2"
            />
        </Popup>
    );
};

export default InviteSheet;
