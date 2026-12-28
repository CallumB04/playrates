import type {
    AdminOnboarding,
    AdminOnboardingPath,
    AdminRange,
    AdminWelcome,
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

export const fetchAdminOnboarding = async (
    range: AdminRange
): Promise<AdminOnboarding> =>
    (await api.get<AdminOnboarding>("/admin/onboarding", { params: { range } }))
        .data;

export const fetchWelcomePath = async (
    userId: string
): Promise<AdminOnboardingPath | null> =>
    (await api.get<AdminOnboardingPath | null>(`/admin/onboarding/${userId}`))
        .data;
