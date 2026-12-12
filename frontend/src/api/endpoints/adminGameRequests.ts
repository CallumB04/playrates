import type {
    AdminGameRequest,
    AdminGameRequestsQuery,
    GameRequest,
    Paginated,
    ResolveGameRequestInput,
} from "@playrates/shared";
import { api } from "..";

// Apart from the library's half, so each lands in the one chunk that uses it.

export const fetchAdminGameRequests = async (
    query: Partial<AdminGameRequestsQuery>
): Promise<Paginated<AdminGameRequest>> => {
    const { data } = await api.get<Paginated<AdminGameRequest>>(
        "/admin/game-requests",
        { params: query }
    );
    return data;
};

export const resolveGameRequest = async (
    id: number,
    input: ResolveGameRequestInput
): Promise<GameRequest> => {
    const { data } = await api.patch<GameRequest>(
        `/admin/game-requests/${id}`,
        input
    );
    return data;
};
