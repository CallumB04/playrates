import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../api";
import { fetchWrapped } from "../../api/endpoints/wrapped";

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
