import { useId, useState } from "react";
import type { FriendEdge } from "@playrates/shared";
import Panel, { PanelCount } from "../../../components/ui/Panel";
import Button from "../../../components/ui/Button";
import Popup from "../../../components/ui/Popup";
import { useFriendRelation } from "../../../hooks/queries/useFriends";
import { formatCount } from "../../../lib/format";
import { cn } from "../../../lib/cn";
import FriendRow from "./FriendRow";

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

/** Which way the requests under it went. */
const Direction = ({ children }: { children: string }) => (
    <h3 className="text-body-sm font-semibold text-content-secondary">
        {children}
    </h3>
);

/** How many you've sent show before the rest go behind "See all". */
const SENT_SHOWN = 3;

const SentPopup = ({
    sent,
    onClose,
}: {
    sent: FriendEdge[];
    onClose: () => void;
}) => {
    const titleId = useId();
    return (
        <Popup
            titleId={titleId}
            title="Requests you’ve sent"
            tone="plain"
            onClose={onClose}
        >
            <ul className="-mx-2.5 flex flex-col">
                {sent.map((edge) => (
                    <li key={edge.user.id}>
                        <SentRow edge={edge} />
                    </li>
                ))}
            </ul>
        </Popup>
    );
};

/** The ones you've sent: nothing to do but wait, so a few of them, quietly,
 *  with the rest a press away. */
const Sent = ({ sent }: { sent: FriendEdge[] }) => {
    const [all, setAll] = useState(false);
    return (
        <section aria-label="Requests you’ve sent">
            <header className="flex min-h-9 items-center justify-between gap-3 px-2.5">
                <Direction>Sent</Direction>
                {sent.length > SENT_SHOWN && (
                    <Button
                        variant="ghost"
                        size="sm"
                        aria-haspopup="dialog"
                        onClick={() => setAll(true)}
                        className="-mr-1.5 max-sm:min-h-11"
                    >
                        See all {formatCount(sent.length)}
                    </Button>
                )}
            </header>
            <ul className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 sm:gap-x-4 lg:grid-cols-3">
                {sent.slice(0, SENT_SHOWN).map((edge, i) => (
                    <li
                        key={edge.user.id}
                        // Two to a row, a third would sit alone.
                        className={cn(i === 2 && "sm:max-lg:hidden")}
                    >
                        <SentRow edge={edge} />
                    </li>
                ))}
            </ul>
            {all && <SentPopup sent={sent} onClose={() => setAll(false)} />}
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
        <Panel
            title="Friend requests"
            accent={received.length > 0}
            trailing={
                received.length > 0 && (
                    <PanelCount value={formatCount(received.length)} accent />
                )
            }
            bodyClassName="flex flex-col gap-2 p-2"
        >
            {received.length > 0 && (
                <section aria-label="Requests you’ve received">
                    <header className="flex min-h-9 items-center px-2.5">
                        <Direction>Received</Direction>
                    </header>
                    <ul className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-2 lg:gap-x-4">
                        {received.map((edge) => (
                            <li key={edge.user.id}>
                                <ReceivedRow edge={edge} />
                            </li>
                        ))}
                    </ul>
                </section>
            )}
            {sent.length > 0 && <Sent sent={sent} />}
        </Panel>
    );
};

export default FriendRequests;
