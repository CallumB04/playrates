import { Link } from "react-router-dom";
import {
    eventPath,
    GIVEAWAY_CLAIM_DAYS,
    pounds,
    type GiveawayEndingNotification,
    type GiveawayFriendsNotification,
    type GiveawayResultsNotification,
    type GiveawayStartedNotification,
    type GiveawayWonNotification,
} from "@playrates/shared";
import { formatCount, plural } from "../../lib/format";
import { ticketsOf } from "../../lib/giveaway";
import { namesOf } from "./notificationSections";
import RowTitle from "./RowTitle";
import { BODY, useOpen } from "./contentParts";
import { summaryOf } from "./notificationSummary";
import type { ContentProps } from "./registry";

type GiveawayNotification =
    | GiveawayStartedNotification
    | GiveawayFriendsNotification
    | GiveawayEndingNotification
    | GiveawayResultsNotification
    | GiveawayWonNotification;

/** Who joined: up to three by name, then how many more. */
const whoJoined = (names: string[], count: number): string => {
    const shown = names.slice(0, 2);
    const more = count - shown.length;
    if (shown.length === 0)
        return `${formatCount(count)} ${plural(count, "friend")}`;
    return more > 0
        ? `${shown.join(", ")} and ${formatCount(more)} ${plural(more, "other")}`
        : namesOf(shown);
};

export const giveawayBody = (n: GiveawayNotification): string => {
    switch (n.kind) {
        case "giveaway_started":
            return `You could win a ${pounds(n.drawPrize)} Steam gift card. Every friend you invite is another ticket.`;
        case "giveaway_friends":
            return `${whoJoined(n.names, n.count)} joined with your link. You have ${ticketsOf(n.tickets)}.`;
        case "giveaway_ending":
            return `Every friend you invite is another ticket in our ${n.name}.`;
        case "giveaway_results":
            return "See who won.";
        case "giveaway_won":
            return `We’ve emailed you. Reply within ${GIVEAWAY_CLAIM_DAYS} days to get it.`;
    }
};

export const GiveawayContent = ({
    notification,
    onNavigate,
}: ContentProps<GiveawayNotification>) => {
    const open = useOpen(notification, onNavigate);
    return (
        <Link
            to={eventPath(notification.slug)}
            onClick={open}
            className="group block"
        >
            <RowTitle>
                <span className="group-hover:underline">
                    {summaryOf([notification])}
                </span>
            </RowTitle>
            <p className={BODY}>{giveawayBody(notification)}</p>
        </Link>
    );
};
