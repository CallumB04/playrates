import type {
    FollowUp,
    FollowUpAnswer,
    FollowUpInput,
} from "@playrates/shared";
import { api } from "../client";

/** The offer that suits what was just saved, if there is one to make. */
export const askFollowUp = async (
    input: FollowUpInput
): Promise<FollowUp | null> =>
    (await api.post<FollowUpAnswer>("/me/follow-ups", input)).data.offer;
