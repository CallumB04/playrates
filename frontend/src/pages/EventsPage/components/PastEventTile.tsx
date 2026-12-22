import { Link } from "react-router-dom";
import { eventPath, igdbSized, type EventSummary } from "@playrates/shared";
import { eventAction } from "../../../lib/events";
import { formatDate } from "../../../lib/format";

/** An event that's over: small and drained of colour, its words under the
 *  picture rather than on it, so it never competes with one still to come.
 *  The colour comes back as you point at it. */
const PastEventTile = ({ event }: { event: EventSummary }) => (
    <li>
        <Link
            to={eventPath(event.slug)}
            className="group flex flex-col gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
        >
            <span className="block aspect-video overflow-hidden rounded-md bg-surface-media">
                {event.artworkUrl && (
                    <img
                        src={igdbSized(event.artworkUrl, "screenshot_med")}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="size-full object-cover opacity-75 grayscale transition duration-300 group-hover:opacity-100 group-hover:grayscale-0 group-focus-visible:opacity-100 group-focus-visible:grayscale-0 motion-reduce:transition-none"
                    />
                )}
            </span>
            <span className="flex flex-col gap-0.5">
                <h3 className="font-display text-base leading-snug font-semibold text-content">
                    {event.name}
                </h3>
                <time
                    dateTime={event.startsAt}
                    className="text-body-sm text-content-muted"
                >
                    {formatDate(event.startsAt)}
                </time>
                <span className="mt-1 text-body-sm font-medium text-content-secondary group-hover:text-content group-hover:underline">
                    {eventAction(event)}
                </span>
            </span>
        </Link>
    </li>
);

export default PastEventTile;
