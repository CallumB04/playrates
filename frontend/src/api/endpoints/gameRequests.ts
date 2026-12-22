import type { CreateGameRequestInput, GameRequest } from "@playrates/shared";
import { api } from "..";

// Not re-exported from api/index: only the library asks.

export const createGameRequest = async (
    input: CreateGameRequestInput
): Promise<GameRequest> => {
    const { data } = await api.post<GameRequest>("/game-requests", input);
    return data;
};
