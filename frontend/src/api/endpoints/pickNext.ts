import type { PickCandidate } from "@playrates/shared";
import { api } from "../client";

/** The games a pick is made from: the backlog unless left out, and the
 *  member's own lists named. */
export const fetchPickPool = async ({
    backlog,
    lists,
}: {
    backlog: boolean;
    lists: number[];
}): Promise<PickCandidate[]> =>
    (
        await api.get<{ data: PickCandidate[] }>("/me/pick", {
            params: {
                ...(backlog ? {} : { backlog: false }),
                ...(lists.length > 0 ? { lists: lists.join(",") } : {}),
            },
        })
    ).data.data;
