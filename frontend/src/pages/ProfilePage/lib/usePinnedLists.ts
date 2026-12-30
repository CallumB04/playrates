import { useQueries } from "@tanstack/react-query";
import { fetchList } from "../../../api/endpoints/lists";
import { queryKeys } from "../../../api/queryKeys";
import { useUserLists } from "../../../hooks/queries/useLists";

/** The pinned lists this viewer can see. One deleted or hidden since goes
 *  quietly. */
export const usePinnedLists = (ids: number[], enabled: boolean) => {
    const lists = useQueries({
        queries: ids.map((id) => ({
            queryKey: queryKeys.lists.detail(id),
            queryFn: () => fetchList(id),
            retry: false,
            enabled,
        })),
    });
    return {
        lists: lists.flatMap((q) => (q.data ? [q.data] : [])),
        isLoading: lists.some((q) => q.isLoading),
    };
};

/** Your lists, to pin from. Only what everyone can see: a hidden list
 *  pinned is an empty card to anyone else. */
export const usePinnableLists = (username: string, enabled = true) => {
    const query = useUserLists(username, {
        sort: "new",
        page: 1,
        limit: 50,
        enabled,
    });
    return {
        ...query,
        lists: (query.data?.data ?? []).filter(
            (l) => l.visibility === "everyone"
        ),
    };
};
