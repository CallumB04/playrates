import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Wrapped } from "@playrates/shared";
import { queryKeys } from "../../api";
import { fetchWrapped, setWrappedSharing } from "../../api/endpoints/wrapped";

export const useWrapped = (
    username: string,
    year: number | null,
    enabled = true
) =>
    useQuery({
        queryKey: queryKeys.wrapped.byYear(username, year ?? 0),
        queryFn: () => fetchWrapped(username, year!),
        enabled: enabled && !!username && year !== null,
    });

/** Lets others see your own year, or stops them. */
export const useShareWrapped = (username: string, year: number) => {
    const client = useQueryClient();
    const key = queryKeys.wrapped.byYear(username, year);
    const show = (shared: boolean) =>
        client.setQueryData<Wrapped>(key, (was) => was && { ...was, shared });
    return useMutation({
        mutationFn: (shared: boolean) => setWrappedSharing(year, shared),
        onMutate: show,
        onError: (_error, shared) => show(!shared),
    });
};
