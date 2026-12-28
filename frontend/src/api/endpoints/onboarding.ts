import type {
    MyProfile,
    Onboarding,
    OnboardingBackground,
    OnboardingGames,
    OnboardingGenre,
    OnboardingList,
    UpdateOnboardingInput,
} from "@playrates/shared";
import { api } from "../client";

export const fetchOnboarding = async (): Promise<Onboarding> =>
    (await api.get<Onboarding>("/me/onboarding")).data;

export const saveOnboarding = async (
    input: UpdateOnboardingInput
): Promise<Onboarding> =>
    (await api.patch<Onboarding>("/me/onboarding", input)).data;

export const fetchOnboardingGames = async (
    list: OnboardingList,
    genres: OnboardingGenre[],
    page: number
): Promise<OnboardingGames> =>
    (
        await api.get<OnboardingGames>("/onboarding/games", {
            params: {
                list,
                page,
                ...(genres.length ? { genres: genres.join(",") } : {}),
            },
        })
    ).data;

export const fetchOnboardingBackgrounds = async (): Promise<
    OnboardingBackground[]
> =>
    (
        await api.get<{ data: OnboardingBackground[] }>(
            "/me/onboarding/backgrounds"
        )
    ).data.data;

export const chooseOnboardingBackground = async (choice: {
    gameId: number;
    url: string;
}): Promise<MyProfile> =>
    (await api.put<MyProfile>("/me/onboarding/background", choice)).data;
