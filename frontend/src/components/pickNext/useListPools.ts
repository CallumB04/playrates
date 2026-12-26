import { useQueries } from "@tanstack/react-query";
import type { PickCandidate } from "@playrates/shared";
import { fetchPickPool } from "../../api";
import { queryKeys } from "../../api/queryKeys";
import { MAX_LISTS } from "./maxLists";

/** Every game these lists would bring to the draw; undefined until they've
 *  all arrived. Asked for a request's worth of lists at a time. */
export const useListPools = (
    ids: number[],
    enabled: boolean
): PickCandidate[] | undefined => {
    const batches: number[][] = [];
    for (let i = 0; i < ids.length; i += MAX_LISTS)
        batches.push(ids.slice(i, i + MAX_LISTS));
    return useQueries({
        queries: batches.map((lists) => ({
            queryKey: queryKeys.gameLogs.pickPool(false, lists),
            queryFn: () => fetchPickPool({ backlog: false, lists }),
            enabled,
        })),
        combine,
    });
};

const combine = (results: { data?: PickCandidate[] }[]) =>
    results.every((r) => r.data)
        ? results.flatMap((r) => r.data ?? [])
        : undefined;
