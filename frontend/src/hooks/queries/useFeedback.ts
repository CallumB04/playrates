import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from "@tanstack/react-query";
import type { AdminFeedbackQuery } from "@playrates/shared";
import {
    fetchAdminFeedback,
    fetchFeedbackSummary,
    markFeedback,
} from "../../api";
import { queryKeys } from "../../api/queryKeys";

export const useAdminFeedback = (query: Partial<AdminFeedbackQuery>) =>
    useQuery({
        queryKey: queryKeys.admin.feedback(query),
        queryFn: () => fetchAdminFeedback(query),
        placeholderData: keepPreviousData,
    });

export const useFeedbackSummary = () =>
    useQuery({
        queryKey: queryKeys.admin.feedbackSummary,
        queryFn: fetchFeedbackSummary,
    });

export const useMarkFeedback = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ id, read }: { id: number; read: boolean }) =>
            markFeedback(id, read),
        onSuccess: () =>
            Promise.all([
                queryClient.invalidateQueries({
                    queryKey: ["admin", "feedback"],
                }),
                queryClient.invalidateQueries({
                    queryKey: queryKeys.admin.attention,
                }),
            ]),
    });
};
