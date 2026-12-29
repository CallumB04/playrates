import { Link } from "react-router-dom";
import { ArrowRight, UserPlus } from "lucide-react";
import { eventPath } from "@playrates/shared";
import Ticket from "../../../components/giveaway/Ticket";
import { useNow } from "../../../components/events/useNow";
import { useInviteFor } from "../../../components/progress/useInviteFor";
import BrandPattern from "../../../components/ui/BrandPattern";
import { useAuth } from "../../../contexts/AuthContext";
import { useGiveaway, useMyTickets } from "../../../hooks/queries/useGiveaway";
import { formatCount } from "../../../lib/format";
import { ticketsOf, timeLeft } from "../../../lib/giveaway";

const ACTION =
    "relative z-10 hidden min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-sm bg-white px-5 font-display text-body-sm font-semibold text-(--ink-950) transition-colors hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:inline-flex";

/** The giveaway on Home: your tickets, how many are in and how long is
 *  left. The whole of it opens the event; the button is what gets you
 *  another ticket, and a phone has only the arrow. */
const GiveawayCard = () => {
    const { user } = useAuth();
    const { data: event } = useGiveaway();
    const { data: mine } = useMyTickets(event?.slug);
    const invite = useInviteFor(user);
    const now = useNow(60_000);
    if (!event?.giveaway || !event.endsAt) return null;

    const { entrants, drawnAt } = event.giveaway;
    const over = drawnAt !== null || now >= Date.parse(event.endsAt);
    const stats = over
        ? [drawnAt ? "The winners are in" : "Picking the winners"]
        : [
              ...(mine && !mine.excluded
                  ? [`You have ${ticketsOf(mine.tickets)}`]
                  : []),
              `${formatCount(entrants)} people in`,
              timeLeft(event.endsAt, now),
          ];

    return (
        <section
            aria-labelledby="home-giveaway"
            className="dark group relative isolate flex items-center gap-5 overflow-hidden rounded-lg px-5 py-4 text-white shadow-plate lg:gap-7 lg:px-6"
        >
            <span aria-hidden className="absolute inset-0 -z-10">
                <BrandPattern
                    lit="none"
                    cell={96}
                    className="brand-ground [--mark-deep:#6440e6]! [--mark-light:#7150f3]!"
                />
            </span>
            {/* The whole card opens the event, under its button. */}
            <Link
                to={eventPath(event.slug)}
                aria-label={event.name}
                className="absolute inset-0 rounded-lg focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
            />
            {!over && mine && !mine.excluded && (
                <Ticket
                    count={mine.tickets}
                    className="w-40 shrink-0 max-md:hidden"
                />
            )}
            <div className="min-w-0 flex-1">
                <h2
                    id="home-giveaway"
                    className="font-display text-section text-balance group-hover:underline lg:text-[1.625rem]"
                >
                    {event.name}
                </h2>
                <p className="mt-1 flex flex-wrap gap-x-5 text-name text-white">
                    {stats.map((stat, i) => (
                        <span
                            key={stat}
                            // Two are plenty across a phone.
                            className={
                                stats.length === 3 && i === 1
                                    ? "max-sm:hidden"
                                    : undefined
                            }
                        >
                            {stat}
                        </span>
                    ))}
                </p>
            </div>
            {over || !user ? (
                <span className={`${ACTION} pointer-events-none`}>
                    {drawnAt ? "See who won" : "See the giveaway"}
                    <ArrowRight size={16} aria-hidden />
                </span>
            ) : (
                <button type="button" onClick={invite.open} className={ACTION}>
                    <UserPlus size={17} aria-hidden />
                    Invite your friends
                </button>
            )}
            <ArrowRight size={20} aria-hidden className="shrink-0 sm:hidden" />
            {invite.sheet}
        </section>
    );
};

export default GiveawayCard;
