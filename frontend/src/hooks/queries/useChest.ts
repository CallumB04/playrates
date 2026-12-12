import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { DailyChest } from "@playrates/shared";
import { fetchChest, openChest, queryKeys } from "../../api";
import { useAuth } from "../../contexts/AuthContext";

/** Today's chest, for a signed-in member. */
export const useDailyChest = () =>
    useQuery({
        queryKey: queryKeys.progress.chest,
        queryFn: fetchChest,
        enabled: !!useAuth().user,
        staleTime: 60_000,
    });

/** Opens it; the tokens it paid show in your progress at once. */
export const useOpenChest = () => {
    const client = useQueryClient();
    return useMutation({
        mutationFn: openChest,
        onSuccess: (opened) => {
            client.setQueryData<DailyChest>(queryKeys.progress.chest, opened);
            void client.invalidateQueries({ queryKey: queryKeys.progress.me });
        },
    });
};
