import { Link } from "react-router-dom";
import { eventPath, type EventSummary } from "@playrates/shared";
import { buttonClass } from "../../../components/ui/buttonClass";
import { useNow } from "../../../components/events/useNow";
import { eventAction, howSoon } from "../../../lib/events";
import Countdown from "../../../components/events/Countdown";
import EventDate from "../../../components/events/EventDate";
import GiveawayArt from "../../../components/giveaway/GiveawayArt";
import EventArt from "./EventArt";
import PosterLogo from "./PosterLogo";

/** An event still to come, after the one that leads: its poster, how soon
 *  it is and what there is to do there. */
const EventTile = ({ event }: { event: EventSummary }) => {
    const now = useNow();
    return (
        <li>
            <Link
                to={eventPath(event.slug)}
                className="dark group relative isolate flex h-full min-h-64 flex-col justify-end overflow-hidden rounded-lg bg-surface-media shadow-plate focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
                {event.giveaway ? (
                    <GiveawayArt small />
                ) : (
                    <EventArt url={event.artworkUrl} size="screenshot_big" />
                )}
                <PosterLogo logo={event.logo} className="top-5 left-5 h-9" />
                <span className="flex flex-col gap-4 p-5">
                    <span className="flex min-w-0 flex-col gap-3">
                        <h3 className="font-display text-2xl leading-tight font-semibold tracking-[-0.02em] text-balance text-content">
                            {event.name}
                        </h3>
                        <span className="flex flex-wrap items-center gap-x-5 gap-y-2">
                            <EventDate iso={event.startsAt} size="sm" />
                            {event.timing === "live" ? (
                                <Countdown event={event} />
                            ) : (
                                <span className="text-body-sm font-medium text-content">
                                    {howSoon(event.startsAt, now)}
                                </span>
                            )}
                        </span>
                    </span>
                    <span
                        className={buttonClass(
                            "secondary",
                            "pointer-events-none w-full sm:w-fit"
                        )}
                    >
                        {eventAction(event)}
                    </span>
                </span>
            </Link>
        </li>
    );
};

export default EventTile;
