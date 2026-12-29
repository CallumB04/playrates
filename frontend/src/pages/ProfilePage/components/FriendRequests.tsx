import { useId, useState, type ComponentType } from "react";
import type { FriendEdge } from "@playrates/shared";
import Button from "../../../components/ui/Button";
import Popup from "../../../components/ui/Popup";
import { useFriendRelation } from "../../../hooks/queries/useFriends";
import { formatCount } from "../../../lib/format";
import { cn } from "../../../lib/cn";
import FriendRow from "./FriendRow";
import Section from "./Section";

const ReceivedRow = ({ edge }: { edge: FriendEdge }) => {
    const { accept, remove, isPending } = useFriendRelation(edge.user.id);

    return (
        <FriendRow
            friend={edge.user}
            stacked
            actions={
                <>
                    <Button
                        size="sm"
                        onClick={() => accept.mutate()}
                        disabled={isPending}
                        aria-label={`Accept ${edge.user.username}’s request`}
                        className="max-sm:min-h-11"
                    >
                        Accept
                    </Button>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => remove.mutate()}
                        disabled={isPending}
                        aria-label={`Decline ${edge.user.username}’s request`}
                        className="max-sm:min-h-11"
                    >
                        Decline
                    </Button>
                </>
            }
        />
    );
};

// Nothing to accept on a request you sent, so the only action is taking it back.
const SentRow = ({ edge }: { edge: FriendEdge }) => {
    const { remove, isPending } = useFriendRelation(edge.user.id);

    return (
        <FriendRow
            friend={edge.user}
            actions={
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => remove.mutate()}
                    disabled={isPending}
                    aria-label={`Cancel your request to ${edge.user.username}`}
                    className="max-sm:min-h-11"
                >
                    Cancel
                </Button>
            }
        />
    );
};

/** How many of each show before the rest go behind "Show all": whole rows
 *  on a laptop, and two on anything smaller. */
const RECEIVED_SHOWN = 4;
const SENT_SHOWN = 3;
const SMALL_SHOWN = 2;

const AllPopup = ({
    title,
    edges,
    Row,
    onClose,
}: {
    title: string;
    edges: FriendEdge[];
    Row: ComponentType<{ edge: FriendEdge }>;
    onClose: () => void;
}) => (
    <Popup titleId={useId()} title={title} tone="plain" onClose={onClose}>
        <ul className="-mx-2.5 flex flex-col">
            {edges.map((edge) => (
                <li key={edge.user.id}>
                    <Row edge={edge} />
                </li>
            ))}
        </ul>
    </Popup>
);

/** Requests going one way: a few of them, with the rest a press away. */
const Direction = ({
    name,
    title,
    edges,
    shown,
    Row,
    className,
}: {
    name: string;
    title: string;
    edges: FriendEdge[];
    shown: number;
    Row: ComponentType<{ edge: FriendEdge }>;
    className: string;
}) => {
    const [all, setAll] = useState(false);
    if (edges.length === 0) return null;
    return (
        <section aria-label={title}>
            <header className="flex min-h-9 items-center justify-between gap-3 px-2.5">
                <h3 className="text-body-sm font-semibold text-content-secondary">
                    {name}
                </h3>
                {edges.length > SMALL_SHOWN && (
                    <Button
                        variant="ghost"
                        size="sm"
                        aria-haspopup="dialog"
                        onClick={() => setAll(true)}
                        className={cn(
                            "-mr-1.5 max-sm:min-h-11",
                            edges.length <= shown && "lg:hidden"
                        )}
                    >
                        Show all {formatCount(edges.length)}
                    </Button>
                )}
            </header>
            <ul
                className={cn(
                    "grid grid-cols-[minmax(0,1fr)] max-lg:*:nth-[n+3]:hidden",
                    className
                )}
            >
                {edges.slice(0, shown).map((edge) => (
                    <li key={edge.user.id}>
                        <Row edge={edge} />
                    </li>
                ))}
            </ul>
            {all && (
                <AllPopup
                    title={title}
                    edges={edges}
                    Row={Row}
                    onClose={() => setAll(false)}
                />
            )}
        </section>
    );
};

/** Requests in both directions, kept apart because only one side can be
 *  accepted. Nothing at all when there are none. */
const FriendRequests = ({ edges }: { edges: FriendEdge[] }) => {
    const received = edges.filter((e) => e.status === "request-received");
    const sent = edges.filter((e) => e.status === "request-sent");
    if (received.length === 0 && sent.length === 0) return null;

    return (
        <Section title="Friend requests">
            <div className="-mx-2.5 flex flex-col gap-3">
                <Direction
                    name="Received"
                    title="Requests you’ve received"
                    edges={received}
                    shown={RECEIVED_SHOWN}
                    Row={ReceivedRow}
                    className="lg:grid-cols-2 lg:gap-x-4"
                />
                <Direction
                    name="Sent"
                    title="Requests you’ve sent"
                    edges={sent}
                    shown={SENT_SHOWN}
                    Row={SentRow}
                    className="sm:grid-cols-2 sm:gap-x-4 lg:grid-cols-3"
                />
            </div>
        </Section>
    );
};

export default FriendRequests;
