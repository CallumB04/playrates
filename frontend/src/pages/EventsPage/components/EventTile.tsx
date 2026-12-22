import { Link } from "react-router-dom";
import { eventPath, type EventSummary } from "@playrates/shared";
import { buttonClass } from "../../../components/ui/buttonClass";
import Tag from "../../../components/ui/Tag";
import { useNow } from "../../../components/events/useNow";
import { eventAction, howSoon } from "../../../lib/events";
import { formatWeekdayTime } from "../../../lib/format";
import EventArt from "./EventArt";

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
                <EventArt url={event.artworkUrl} size="screenshot_big" />
                <span className="flex flex-col gap-4 p-5">
                    <span className="flex min-w-0 flex-col gap-2">
                        <Tag tone={event.timing === "live" ? "live" : "brand"}>
                            {event.timing === "live"
                                ? "On now"
                                : howSoon(event.startsAt, now)}
                        </Tag>
                        <h3 className="font-display text-[24px] leading-tight font-semibold tracking-[-0.02em] text-balance text-content">
                            {event.name}
                        </h3>
                        <time
                            dateTime={event.startsAt}
                            className="text-body-sm text-content-secondary"
                        >
                            {formatWeekdayTime(event.startsAt)}
                        </time>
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
