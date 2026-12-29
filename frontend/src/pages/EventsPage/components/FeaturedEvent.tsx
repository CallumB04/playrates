import { Link } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import { eventPath, type EventSummary } from "@playrates/shared";
import Countdown from "../../../components/events/Countdown";
import EventDate from "../../../components/events/EventDate";
import { buttonClass } from "../../../components/ui/buttonClass";
import { eventAction } from "../../../lib/events";
import { cn } from "../../../lib/cn";
import GiveawayArt from "../../../components/giveaway/GiveawayArt";
import EventArt from "./EventArt";
import PosterLogo from "./PosterLogo";

/**
 * The event that's on, or on next, as a poster: its art across the page,
 * its name large on it, and when it is. One that's on has a gold edge, and
 * watching it is the thing to press.
 */
const FeaturedEvent = ({ event }: { event: EventSummary }) => {
    const live = event.timing === "live";
    const watchFirst = live && event.watchUrl !== null;
    return (
        <section
            aria-labelledby="featured-event"
            className={cn(
                "dark group relative isolate flex min-h-[26rem] flex-col justify-end overflow-hidden rounded-lg bg-surface-media shadow-lifted sm:min-h-[28rem]",
                live && "ring-2 ring-accent",
                // On purple rather than a picture, the greys go.
                event.giveaway && "[--content-secondary:#fff]"
            )}
        >
            {event.giveaway ? (
                <GiveawayArt />
            ) : (
                <EventArt url={event.artworkUrl} size="1080p" />
            )}
            <PosterLogo
                logo={event.logo}
                className="top-5 left-5 h-9 sm:top-8 sm:left-8 sm:h-14"
            />
            {/* The whole poster opens the event. A layer of its own rather
                than the button stretched, which the button's press would
                shrink mid-click. Out of the tab order: the button is the way
                in for a keyboard. */}
            <Link
                to={eventPath(event.slug)}
                tabIndex={-1}
                aria-hidden
                className="absolute inset-0"
            />
            <div className="flex flex-col gap-6 p-5 sm:p-8 lg:flex-row lg:items-end lg:justify-between">
                <div className="flex min-w-0 flex-col gap-5">
                    <h2
                        id="featured-event"
                        className="font-display text-title text-balance text-content sm:text-display"
                    >
                        {event.name}
                    </h2>
                    {/* The status drops under the date whole, rather than
                        its end time breaking into a column beside it. */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 sm:gap-6">
                        {/* When it ends is what counts. */}
                        {!(event.giveaway && live) && (
                            <EventDate iso={event.startsAt} />
                        )}
                        <Countdown event={event} />
                    </div>
                </div>
                <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
                    {event.watchUrl && (
                        <a
                            href={event.watchUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={buttonClass(
                                watchFirst ? "primary" : "secondary",
                                "relative z-10 w-full sm:w-auto"
                            )}
                        >
                            {live ? "Watch live" : "Where to watch"}
                            <ExternalLink size={14} aria-hidden />
                        </a>
                    )}
                    <Link
                        to={eventPath(event.slug)}
                        className={buttonClass(
                            watchFirst
                                ? "secondary"
                                : event.giveaway
                                  ? "bare"
                                  : "primary",
                            cn(
                                "relative z-10 w-full sm:w-auto",
                                event.giveaway &&
                                    "border-white bg-white font-semibold text-(--ink-950) hover:bg-white/90"
                            )
                        )}
                    >
                        {eventAction(event)}
                    </Link>
                </div>
            </div>
        </section>
    );
};

export default FeaturedEvent;
