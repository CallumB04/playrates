import { useId, type ComponentType } from "react";
import type { FriendEdge } from "@playrates/shared";
import { useFriendRelation } from "../../hooks/queries/useFriends";
import Button from "../ui/Button";
import Popup from "../ui/Popup";
import FriendRow from "./FriendRow";

/** Someone who has asked to be friends, with the two answers. */
export const ReceivedRow = ({
    edge,
    dense = false,
}: {
    edge: FriendEdge;
    dense?: boolean;
}) => {
    const { accept, remove, isPending } = useFriendRelation(edge.user.id);

    return (
        <FriendRow
            friend={edge.user}
            stacked={!dense}
            dense={dense}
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

/** The same in one line, for the bell's list. */
export const RequestLine = ({ edge }: { edge: FriendEdge }) => (
    <ReceivedRow edge={edge} dense />
);

/** Every request going one way, in a list of their own. */
export const RequestsPopup = ({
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
