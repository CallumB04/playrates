import { Link } from "react-router-dom";
import { UserPlus } from "lucide-react";
import {
    eventPath,
    GIVEAWAY_INVITE,
    giftCard,
    pounds,
    type EventSummary,
} from "@playrates/shared";
import Countdown from "../../../components/events/Countdown";
import { useNow } from "../../../components/events/useNow";
import GiveawayGround from "../../../components/giveaway/GiveawayGround";
import Ticket from "../../../components/giveaway/Ticket";
import { buttonClass } from "../../../components/ui/buttonClass";
import { useAuth } from "../../../contexts/AuthContext";
import { useTicketOffer } from "../../../hooks/queries/useGiveaway";
import { cn } from "../../../lib/cn";
import { giveawayInvitePath, timeLeft } from "../../../lib/giveaway";

const WHITE = "border-white bg-white font-semibold text-(--ink-950)";
const CLEAR =
    "border-white/45 bg-transparent font-semibold text-white hover:border-white hover:bg-white/10";

/**
 * A giveaway at the top of the events page: what a friend gets you, beside
 * the ticket itself. Inviting is the thing to press, and the giveaway is
 * the other.
 */
const GiveawayPoster = ({ event }: { event: EventSummary }) => {
    const { user } = useAuth();
    const now = useNow();
    const offered = useTicketOffer();
    const path = eventPath(event.slug);
    const { drawPrize, invitePrize } = event.giveaway!;
    const live = event.timing === "live";
    const inviting = live && !!user && !!offered;
    return (
        <section
            aria-labelledby="featured-event"
            className="dark relative isolate grid items-center gap-7 overflow-hidden rounded-lg p-6 text-white shadow-lifted sm:p-10 lg:min-h-96 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:gap-14 lg:p-14"
        >
            <GiveawayGround cell={130} />
            {/* The whole poster opens the giveaway, under its buttons. */}
            <Link
                to={path}
                tabIndex={-1}
                aria-hidden
                className="absolute inset-0"
            />
            <Ticket
                count={1}
                className="pointer-events-none w-44 sm:w-60 lg:order-last lg:w-full"
            />
            <div className="pointer-events-none flex flex-col">
                <h2
                    id="featured-event"
                    className="font-display text-title text-balance sm:text-display"
                >
                    {event.name}
                </h2>
                <p className="mt-3 max-w-[38ch] text-body text-balance lg:text-[1.25rem] lg:leading-relaxed">
                    Every friend you invite is another ticket for the{" "}
                    {giftCard(drawPrize)}, and whoever invites the most gets a{" "}
                    {pounds(invitePrize)} one.
                </p>
                {live ? (
                    <p className="mt-3 text-name font-semibold text-(--gold-400) tabular-nums">
                        {timeLeft(event.endsAt!, now)}
                    </p>
                ) : (
                    <Countdown event={event} className="mt-5 self-start" />
                )}
                <div className="pointer-events-auto mt-7 flex flex-col gap-3 sm:flex-row">
                    {inviting && (
                        <Link
                            to={giveawayInvitePath(event.slug)}
                            className={buttonClass(
                                "bare",
                                cn("relative", WHITE, "hover:bg-white/90"),
                                "lg"
                            )}
                        >
                            <UserPlus size={18} aria-hidden />
                            {GIVEAWAY_INVITE}
                        </Link>
                    )}
                    <Link
                        to={path}
                        className={buttonClass(
                            "bare",
                            cn("relative", inviting ? CLEAR : WHITE),
                            "lg"
                        )}
                    >
                        See the giveaway
                    </Link>
                </div>
            </div>
        </section>
    );
};

export default GiveawayPoster;
