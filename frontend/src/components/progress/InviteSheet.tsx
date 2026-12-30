import { useId, type ReactNode } from "react";
import { GIVEAWAY_INVITE, giftCard, REFERRAL } from "@playrates/shared";
import { Sparkles, Ticket as TicketIcon } from "lucide-react";
import Popup from "../ui/Popup";
import GiveawayGround from "../giveaway/GiveawayGround";
import Ticket from "../giveaway/Ticket";
import { CopyLink, ShareTargets } from "../share/ShareParts";
import { useTicketOffer } from "../../hooks/queries/useGiveaway";
import { TokenCoin } from "./TokenAmount";
import { inviteUrl } from "./inviteUrl";

const Line = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => (
    <li className="flex items-center gap-2.5 text-body-sm font-semibold text-content tabular-nums">
        <span aria-hidden className="grid size-5 shrink-0 place-items-center">
            {icon}
        </span>
        {children}
    </li>
);

const Gets = ({
    who,
    ticket,
    xp,
    tokens,
}: {
    who: string;
    ticket: boolean;
    xp: number;
    tokens: number;
}) => (
    <div className="rounded-md bg-surface-sunken p-4">
        <h3 className="font-display text-name font-semibold text-content">
            {who}
        </h3>
        <ul className="mt-3 flex flex-col gap-2.5">
            {ticket && (
                <Line
                    icon={
                        <TicketIcon size={19} className="text-accent-content" />
                    }
                >
                    1 ticket
                </Line>
            )}
            <Line icon={<Sparkles size={18} className="text-accent-content" />}>
                {xp} XP
            </Line>
            <Line icon={<TokenCoin className="size-[18px]" />}>
                {tokens} tokens
            </Line>
        </ul>
    </div>
);

/**
 * Your invite: what it's worth to you both, and the link to send. Only the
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
                <div className="dark relative isolate flex items-center gap-5 overflow-hidden px-5 pt-9 pb-6 text-white sm:px-7 sm:pt-8 sm:pr-16 sm:pb-7">
                    <GiveawayGround cell={84} />
                    {live && (
                        <Ticket
                            count={1}
                            className="w-28 shrink-0 -rotate-6 sm:w-32"
                        />
                    )}
                    <div className="min-w-0">
                        <h2
                            id={titleId}
                            className="font-display text-section leading-tight text-balance sm:text-2xl"
                        >
                            {live ? GIVEAWAY_INVITE : "Invite friends"}
                        </h2>
                        {live && (
                            <p className="mt-1.5 text-body-sm text-pretty">
                                Every ticket is a chance to win a{" "}
                                {giftCard(live.giveaway.drawPrize)}.
                            </p>
                        )}
                    </div>
                </div>
            }
        >
            <p className="pt-5 text-body text-content sm:pt-6">
                Send your link to a friend. When they join:
            </p>
            <div className="mt-5 grid grid-cols-2 gap-3">
                <Gets
                    who="You get"
                    ticket={!!live}
                    xp={REFERRAL.inviterXp}
                    tokens={REFERRAL.inviterTokens}
                />
                <Gets
                    who="They get"
                    ticket={!!live}
                    xp={REFERRAL.welcomeXp}
                    tokens={REFERRAL.welcomeTokens}
                />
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
