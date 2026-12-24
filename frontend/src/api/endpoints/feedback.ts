import type {
    AdminFeedback,
    AdminFeedbackQuery,
    CreateFeedbackInput,
    FeedbackSummary,
    Paginated,
} from "@playrates/shared";
import { api } from "../client";

export const sendFeedback = async (
    input: CreateFeedbackInput
): Promise<void> => {
    await api.post("/feedback", input);
};

export const fetchAdminFeedback = async (
    query: Partial<AdminFeedbackQuery>
): Promise<Paginated<AdminFeedback>> => {
    const { data } = await api.get<Paginated<AdminFeedback>>(
        "/admin/feedback",
        { params: query }
    );
    return data;
};

export const fetchFeedbackSummary = async (): Promise<FeedbackSummary> => {
    const { data } = await api.get<FeedbackSummary>("/admin/feedback/summary");
    return data;
};

export const markFeedback = async (
    id: number,
    read: boolean
): Promise<void> => {
    await api.patch(`/admin/feedback/${id}`, { read });
};
