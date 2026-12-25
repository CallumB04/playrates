import { EVENTS_WORDS } from "@playrates/shared";
import { useEvents } from "../../hooks/queries/useEvents";
import { usePageMeta } from "../../hooks/usePageMeta";
import PageHeader from "../../components/ui/PageHeader";
import EmptyPlate, { EmptyNote } from "../../components/ui/EmptyPlate";
import LoadFailed from "../../components/ui/LoadFailed";
import { TextSkeleton } from "../../components/ui/Skeleton";
import EventCredit from "../../components/events/EventCredit";
import FeaturedEvent from "./components/FeaturedEvent";
import EventTile from "./components/EventTile";
import PastEventTile from "./components/PastEventTile";
import { withOwnArt } from "../../lib/events";

const NOTHING_ON = "When something’s happening, you’ll find it here.";

/** What's on: the event on now or next leads, then the rest to come, then
 *  the ones gone. */
const EventsPage = () => {
    const { data: events, isLoading, isError, refetch } = useEvents();
    usePageMeta({
        title: EVENTS_WORDS.title,
        description: EVENTS_WORDS.description,
    });

    // One on now leads, then the soonest to come.
    const ahead = (events ?? [])
        .filter((e) => e.timing !== "past")
        .sort(
            (a, b) =>
                Number(b.timing === "live") - Number(a.timing === "live") ||
                Date.parse(a.startsAt) - Date.parse(b.startsAt)
        );
    const shown = withOwnArt([
        ...ahead,
        ...(events ?? []).filter((e) => e.timing === "past"),
    ]);
    const [lead, ...later] = shown.filter((e) => e.timing !== "past");
    const past = shown.filter((e) => e.timing === "past");

    return (
        <section className="flex flex-col gap-10">
            <PageHeader title={EVENTS_WORDS.title} />
            {isLoading ? (
                <TextSkeleton lines={4} />
            ) : isError && !events ? (
                <LoadFailed
                    title="These events didn’t load"
                    onRetry={() => void refetch()}
                />
            ) : (events ?? []).length === 0 ? (
                <EmptyPlate title="Nothing on right now" body={NOTHING_ON} />
            ) : (
                <>
                    {lead ? (
                        <FeaturedEvent event={lead} />
                    ) : (
                        <EmptyNote>{NOTHING_ON}</EmptyNote>
                    )}
                    {later.length > 0 && (
                        <div className="flex flex-col gap-4">
                            <h2 className="font-display text-section text-content">
                                Coming up
                            </h2>
                            <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4">
                                {later.map((event) => (
                                    <EventTile key={event.id} event={event} />
                                ))}
                            </ul>
                        </div>
                    )}
                    {past.length > 0 && (
                        <div className="flex flex-col gap-4">
                            <h2 className="font-display text-section text-content">
                                Past events
                            </h2>
                            <ul className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4">
                                {past.map((event) => (
                                    <PastEventTile
                                        key={event.id}
                                        event={event}
                                    />
                                ))}
                            </ul>
                        </div>
                    )}
                    <EventCredit events={events ?? []} />
                </>
            )}
        </section>
    );
};

export default EventsPage;
