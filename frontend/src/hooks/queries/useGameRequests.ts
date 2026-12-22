import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from "@tanstack/react-query";
import type {
    GameRequestStatus,
    ResolveGameRequestInput,
} from "@playrates/shared";
import { queryKeys } from "../../api/queryKeys";
import {
    fetchAdminGameRequests,
    resolveGameRequest,
} from "../../api/endpoints/adminGameRequests";

export const useAdminGameRequests = (status: GameRequestStatus, page: number) =>
    useQuery({
        queryKey: queryKeys.admin.gameRequests(status, page),
        queryFn: () => fetchAdminGameRequests({ status, page }),
        placeholderData: keepPreviousData,
    });

export const useResolveGameRequest = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({
            id,
            input,
        }: {
            id: number;
            input: ResolveGameRequestInput;
        }) => resolveGameRequest(id, input),
        onSuccess: () =>
            queryClient.invalidateQueries({
                queryKey: ["admin", "games", "requests"],
            }),
    });
};
