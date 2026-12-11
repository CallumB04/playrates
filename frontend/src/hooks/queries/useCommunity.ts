import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from "@tanstack/react-query";
import type {
    CreateMessageInput,
    CreateThreadInput,
    PatchNote,
    RichTextDoc,
    ReactionKey,
    ThreadDetail,
} from "@playrates/shared";
import {
    createThread,
    deleteMessage,
    deleteThread,
    editMessage,
    editPatchNote,
    fetchLatestReplies,
    fetchPatchNotes,
    fetchTalkedAboutGames,
    fetchThread,
    fetchThreads,
    fetchTrendingThreads,
    postMessage,
    postPatchNote,
    queryKeys,
    toggleMessageVote,
    type ThreadListFilters,
} from "../../api";
import { setThreadFollowing } from "../../api/endpoints/social";

export const useThreads = (filters: ThreadListFilters, enabled = true) =>
    useQuery({
        queryKey: queryKeys.community.threads({ ...filters }),
        queryFn: () => fetchThreads(filters),
        placeholderData: keepPreviousData,
        enabled,
    });

export const useTrendingThreads = (limit = 3) =>
    useQuery({
        queryKey: queryKeys.community.trending(limit),
        queryFn: () => fetchTrendingThreads(limit),
        staleTime: 60_000,
    });

export const useTalkedAboutGames = (limit = 5) =>
    useQuery({
        queryKey: queryKeys.community.games(limit),
        queryFn: () => fetchTalkedAboutGames(limit),
        staleTime: 60_000,
    });

export const useLatestReplies = (limit = 4) =>
    useQuery({
        queryKey: queryKeys.community.latest(limit),
        queryFn: () => fetchLatestReplies(limit),
        staleTime: 30_000,
    });

export const usePatchNotes = () =>
    useQuery({
        queryKey: queryKeys.community.patchNotes,
        queryFn: fetchPatchNotes,
        staleTime: 5 * 60_000,
    });

export const useThread = (threadId: number | undefined) =>
    useQuery({
        queryKey: queryKeys.community.thread(threadId ?? 0),
        queryFn: () => fetchThread(threadId!),
        enabled: typeof threadId === "number" && threadId > 0,
    });

/** Following shows at once and goes back if the save fails. */
export const useFollowThread = (threadId: number) => {
    const client = useQueryClient();
    const key = queryKeys.community.thread(threadId);
    return useMutation({
        mutationFn: (following: boolean) =>
            setThreadFollowing(threadId, following),
        onMutate: async (following) => {
            await client.cancelQueries({ queryKey: key });
            const before = client.getQueryData<ThreadDetail>(key);
            if (before) client.setQueryData(key, { ...before, following });
            return { before };
        },
        onError: (_error, _following, context) => {
            if (context?.before) client.setQueryData(key, context.before);
        },
    });
};

/** Most recently posted in first, which the full list cannot do: it sorts
 *  by the threads' own activity. */
/** Refetch rather than patch, as reviews do: one message moves a thread's
 *  tallies, its place in the list, trending and a profile at once. */
export const useCommunityMutations = () => {
    const client = useQueryClient();
    const invalidate = () =>
        Promise.all([
            client.invalidateQueries({ queryKey: queryKeys.community.all }),
            // A patch notes entry is only sendable once it is in this list.
            client.invalidateQueries({ queryKey: queryKeys.admin.patchNotes }),
        ]);

    return {
        createThread: useMutation({
            mutationFn: (input: CreateThreadInput) => createThread(input),
            onSuccess: invalidate,
        }),
        post: useMutation({
            mutationFn: ({
                threadId,
                input,
            }: {
                threadId: number;
                input: CreateMessageInput;
            }) => postMessage(threadId, input),
            onSuccess: invalidate,
        }),
        edit: useMutation({
            mutationFn: ({
                messageId,
                body,
            }: {
                messageId: number;
                body: RichTextDoc;
            }) => editMessage(messageId, body),
            onSuccess: invalidate,
        }),
        postPatchNote: useMutation({
            mutationFn: (note: PatchNote) => postPatchNote(note),
            onSuccess: invalidate,
        }),
        editPatchNote: useMutation({
            mutationFn: ({
                messageId,
                note,
            }: {
                messageId: number;
                note: PatchNote;
            }) => editPatchNote(messageId, note),
            onSuccess: invalidate,
        }),
        remove: useMutation({
            mutationFn: (messageId: number) => deleteMessage(messageId),
            onSuccess: invalidate,
        }),
        removeThread: useMutation({
            mutationFn: (threadId: number) => deleteThread(threadId),
            onSuccess: invalidate,
        }),
        vote: useMutation({
            mutationFn: ({
                messageId,
                reaction,
            }: {
                messageId: number;
                reaction?: ReactionKey;
            }) => toggleMessageVote(messageId, reaction),
            onSuccess: invalidate,
        }),
    };
};
