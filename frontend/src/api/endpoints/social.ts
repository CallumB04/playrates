import type { BlockedUser, NewMember } from "@playrates/shared";
import { api } from "../client";

/* Not re-exported from the api index: every page that uses these is lazy,
   and the index is part of the first load. */

export const fetchBlocked = async (): Promise<BlockedUser[]> =>
    (await api.get<{ data: BlockedUser[] }>("/me/blocks")).data.data;

export const blockUser = async (userId: string): Promise<void> => {
    await api.post("/me/blocks", { userId });
};

export const unblockUser = async (userId: string): Promise<void> => {
    await api.delete(`/me/blocks/${userId}`);
};

export const fetchNewMembers = async (): Promise<NewMember[]> =>
    (await api.get<{ data: NewMember[] }>("/me/friends/new")).data.data;

export const setThreadFollowing = async (
    threadId: number,
    following: boolean
): Promise<{ following: boolean }> => {
    const { data } = await api.put<{ following: boolean }>(
        `/community/threads/${threadId}/follow`,
        { following }
    );
    return data;
};
