import { useId, type ReactNode } from "react";
import { GIVEAWAY_INVITE, giftCard, pounds, REFERRAL } from "@playrates/shared";
import { Sparkles, Ticket } from "lucide-react";
import Popup from "../ui/Popup";
import GiveawayGround from "../giveaway/GiveawayGround";
import { CopyLink, ShareTargets } from "../share/ShareParts";
import { useTicketOffer } from "../../hooks/queries/useGiveaway";
import { TokenCoin } from "./TokenAmount";
import { inviteUrl } from "./inviteUrl";

const Line = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => (
    <li className="flex items-center gap-1.5 text-body-sm font-semibold whitespace-nowrap text-content tabular-nums sm:gap-2.5 sm:text-name">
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
                <div className="dark relative isolate overflow-hidden px-5 pt-9 pb-6 text-white sm:px-7 sm:pt-8 sm:pb-7">
                    <GiveawayGround cell={84} />
                    <h2
                        id={titleId}
                        className="font-display text-section leading-tight sm:pr-10 sm:text-2xl"
                    >
                        {live ? GIVEAWAY_INVITE : "Invite friends"}
                    </h2>
                    <p className="mt-1.5 text-body-sm sm:text-body">
                        {live
                            ? `Every friend you invite is a chance to win a ${pounds(live.giveaway.drawPrize)} or ${giftCard(live.giveaway.invitePrize)}.`
                            : "Send your link to a friend you play with."}
                    </p>
                </div>
            }
        >
            <p className="pt-5 text-body text-content sm:pt-6">
                When a friend joins with your link, you get:
            </p>
            <ul className="mt-4 flex items-center justify-around gap-3 rounded-md bg-surface-sunken px-3 py-5 sm:px-5">
                {live && (
                    <Line
                        icon={
                            <Ticket size={22} className="text-accent-content" />
                        }
                    >
                        1 ticket
                    </Line>
                )}
                <Line
                    icon={
                        <Sparkles size={21} className="text-accent-content" />
                    }
                >
                    {REFERRAL.inviterXp} XP
                </Line>
                <Line icon={<TokenCoin className="size-[21px]" />}>
                    {REFERRAL.inviterTokens} tokens
                </Line>
            </ul>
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
