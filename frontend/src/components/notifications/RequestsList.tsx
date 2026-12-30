import { useEffect } from "react";
import { useMyFriends } from "../../hooks/queries/useFriends";
import { formatCount, plural } from "../../lib/format";
import { RequestLine, RequestsPopup } from "../friends/RequestRows";

/** Every friend request waiting, opened from the bell. It closes itself once
 *  the last is answered. */
const RequestsList = ({ onClose }: { onClose: () => void }) => {
    const { data } = useMyFriends();
    const edges = data?.filter((e) => e.status === "request-received");
    const done = edges?.length === 0;
    useEffect(() => {
        if (done) onClose();
    }, [done, onClose]);
    if (!edges || done) return null;
    return (
        <RequestsPopup
            title={`${formatCount(edges.length)} friend ${plural(edges.length, "request")}`}
            edges={edges}
            Row={RequestLine}
            onClose={onClose}
        />
    );
};

export default RequestsList;
