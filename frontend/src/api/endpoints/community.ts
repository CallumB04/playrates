import type {
    CommunityMessage,
    CreateMessageInput,
    CreateThreadInput,
    LatestReply,
    MemberReply,
    TalkedAboutGame,
    Paginated,
    PatchNote,
    PatchNotesSummary,
    RichTextDoc,
    ThreadCard,
    ThreadDetail,
    ThreadCategory,
    ThreadSort,
    TrendingThread,
    VoteResult,
    ReactionKey,
} from "@playrates/shared";
import { THREAD_PAGE_SIZE } from "@playrates/shared";
import type { ThreadPart } from "../../lib/threadParts";
import { api } from "../client";
import { compactParams } from "./games";

export interface ThreadListFilters {
    gameId?: number;
    topic?: ThreadCategory;
    /** A username: threads they started or replied to. */
    participant?: string;
    /** Matched against titles, the game and every message. */
    q?: string;
    sort?: ThreadSort;
    page?: number;
    limit?: number;
}

export const fetchThreads = async (
    filters: ThreadListFilters = {}
): Promise<Paginated<ThreadCard>> => {
    const { data } = await api.get<Paginated<ThreadCard>>(
        "/community/threads",
        { params: compactParams(filters) }
    );
    return data;
};

export const fetchTrendingThreads = async (
    limit = 3
): Promise<TrendingThread[]> => {
    const { data } = await api.get<TrendingThread[]>("/community/trending", {
        params: { limit },
    });
    return data;
};

export const fetchTalkedAboutGames = async (
    limit = 5
): Promise<TalkedAboutGame[]> => {
    const { data } = await api.get<TalkedAboutGame[]>("/community/games", {
        params: { limit },
    });
    return data;
};

export const fetchLatestReplies = async (limit = 4): Promise<LatestReply[]> => {
    const { data } = await api.get<LatestReply[]>("/community/latest", {
        params: { limit },
    });
    return data;
};

export const fetchMemberReplies = async (
    username: string,
    { page, limit }: { page: number; limit: number }
): Promise<Paginated<MemberReply>> => {
    const { data } = await api.get<Paginated<MemberReply>>(
        "/community/replies",
        { params: { username, page, limit } }
    );
    return data;
};

export const fetchPatchNotes = async (): Promise<PatchNotesSummary> => {
    const { data } = await api.get<PatchNotesSummary>(
        "/community/patch-notes",
        { anonymous: true }
    );
    return data;
};

/** Part of a thread. The patch notes always come whole. */
export const fetchThreadPart = async (
    threadId: number,
    part: ThreadPart = {}
): Promise<ThreadDetail> => {
    const { data } = await api.get<ThreadDetail>(
        `/community/threads/${threadId}`,
        { params: compactParams({ ...part, limit: THREAD_PAGE_SIZE }) }
    );
    return data;
};

export const createThread = async (
    input: CreateThreadInput
): Promise<ThreadDetail> => {
    const { data } = await api.post<ThreadDetail>("/community/threads", input);
    return data;
};

export const postMessage = async (
    threadId: number,
    input: CreateMessageInput
): Promise<CommunityMessage> => {
    const { data } = await api.post<CommunityMessage>(
        `/community/threads/${threadId}/messages`,
        input
    );
    return data;
};

export const editMessage = async (
    messageId: number,
    body: RichTextDoc
): Promise<CommunityMessage> => {
    const { data } = await api.patch<CommunityMessage>(
        `/community/messages/${messageId}`,
        { body }
    );
    return data;
};

export const postPatchNote = async (
    note: PatchNote
): Promise<CommunityMessage> => {
    const { data } = await api.post<CommunityMessage>(
        "/community/patch-notes",
        note
    );
    return data;
};

export const editPatchNote = async (
    messageId: number,
    note: PatchNote
): Promise<CommunityMessage> => {
    const { data } = await api.put<CommunityMessage>(
        `/community/patch-notes/${messageId}`,
        note
    );
    return data;
};

export const deleteMessage = async (messageId: number): Promise<void> => {
    await api.delete(`/community/messages/${messageId}`);
};

export const deleteThread = async (threadId: number): Promise<void> => {
    await api.delete(`/community/threads/${threadId}`);
};

export const toggleMessageVote = async (
    messageId: number,
    reaction: ReactionKey = "upvote"
): Promise<VoteResult> => {
    const { data } = await api.post<VoteResult>(
        `/community/messages/${messageId}/vote`,
        { reaction }
    );
    return data;
};

/** The compressed picture as raw bytes, as the avatar upload sends it. */
export const uploadCommunityImage = async (
    image: Blob
): Promise<{ url: string }> => {
    const { data } = await api.post<{ url: string }>(
        "/community/images",
        image,
        { headers: { "Content-Type": image.type } }
    );
    return data;
};
