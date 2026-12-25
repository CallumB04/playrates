import type {
    AdminRange,
    AdminWelcome,
    AdminWelcomePath,
    WelcomeEvent,
} from "@playrates/shared";
import { api } from "../client";

export const sendWelcomeStep = async (event: WelcomeEvent): Promise<void> => {
    await api.post("/me/welcome/events", event);
};

export const fetchAdminWelcome = async (
    range: AdminRange
): Promise<AdminWelcome> =>
    (await api.get<AdminWelcome>("/admin/welcome", { params: { range } })).data;

export const fetchWelcomePath = async (
    userId: string
): Promise<AdminWelcomePath | null> =>
    (await api.get<AdminWelcomePath | null>(`/admin/welcome/${userId}`)).data;
