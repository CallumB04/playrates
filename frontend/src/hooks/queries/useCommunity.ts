import {
    keepPreviousData,
    onlineManager,
    useInfiniteQuery,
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
} from "@playrates/shared";
import {
    createThread,
    deleteMessage,
    deleteThread,
    editMessage,
    editPatchNote,
    fetchLatestReplies,
    fetchMemberReplies,
    fetchPatchNotes,
    fetchTalkedAboutGames,
    fetchThreadPart,
    fetchThreads,
    fetchTrendingThreads,
    postMessage,
    postPatchNote,
    queryKeys,
    toggleMessageVote,
    type ThreadListFilters,
} from "../../api";
import { setThreadFollowing } from "../../api/endpoints/social";
import {
    addMessage,
    changeMessage,
    freshenThread,
    joinParts,
    removeMessage,
    type ThreadPart,
    type ThreadParts,
} from "../../lib/threadParts";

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

/** What somebody has said in the community, newest first. */
export const useMemberReplies = (
    username: string,
    {
        enabled = true,
        ...page
    }: { page: number; limit: number; enabled?: boolean }
) =>
    useQuery({
        queryKey: queryKeys.community.replies(username, page),
        queryFn: () => fetchMemberReplies(username, page),
        enabled: enabled && !!username,
        placeholderData: keepPreviousData,
        staleTime: 30_000,
    });

export const usePatchNotes = () =>
    useQuery({
        queryKey: queryKeys.community.patchNotes,
        queryFn: fetchPatchNotes,
        staleTime: 5 * 60_000,
    });

/**
 * A thread, loaded part by part from the start, or from around one message.
 * The patch notes come whole, in one part.
 */
export const useThreadParts = (threadId: number, around: number | null) => {
    const client = useQueryClient();
    const family = queryKeys.community.thread(threadId);
    const query = useInfiniteQuery({
        queryKey: queryKeys.community.threadFrom(threadId, around),
        queryFn: ({ pageParam }) => fetchThreadPart(threadId, pageParam),
        initialPageParam: (around === null ? {} : { around }) as ThreadPart,
        getNextPageParam: (last): ThreadPart | undefined =>
            last.nextAfter ? { after: last.nextAfter } : undefined,
        getPreviousPageParam: (first): ThreadPart | undefined =>
            first.previousBefore ? { before: first.previousBefore } : undefined,
        select: joinParts,
        // Moving to another part of the thread keeps this one up meanwhile.
        // Offline there's no meanwhile: any part kept is better than none.
        placeholderData: (previous, previousQuery) =>
            previousQuery?.queryKey[2] === threadId
                ? previous
                : onlineManager.isOnline()
                  ? undefined
                  : client
                        .getQueriesData<ThreadParts>({ queryKey: family })
                        .find(([, parts]) => parts)?.[1],
        enabled: threadId > 0,
    });

    /** The counts, after a change already on screen, and anything others
     *  posted at the end meanwhile. One request, however much is loaded. */
    const freshen = async () => {
        const last = query.data?.messages.at(-1)?.id;
        try {
            const latest = await fetchThreadPart(
                threadId,
                last ? { after: last } : {}
            );
            client.setQueriesData<ThreadParts>(
                { queryKey: family },
                (parts) =>
                    parts &&
                    latest.messages
                        .filter((m) => !m.isOpening && !latest.nextAfter)
                        .reduce(addMessage, freshenThread(parts, latest))
            );
        } catch {
            // The change is saved and showing; the counts catch up next visit.
        }
    };

    return { ...query, freshen };
};

/** Following shows at once and goes back if the save fails. */
export const useFollowThread = (threadId: number) => {
    const client = useQueryClient();
    const filter = { queryKey: queryKeys.community.thread(threadId) };
    return useMutation({
        mutationFn: (following: boolean) =>
            setThreadFollowing(threadId, following),
        onMutate: async (following) => {
            await client.cancelQueries(filter);
            const before = client.getQueriesData<ThreadParts>(filter);
            client.setQueriesData<ThreadParts>(
                filter,
                (parts) =>
                    parts &&
                    freshenThread(parts, { ...parts.pages[0]!, following })
            );
            return { before };
        },
        onError: (_error, _following, context) => {
            for (const [key, parts] of context?.before ?? [])
                client.setQueryData(key, parts);
        },
    });
};

/** Refetch rather than patch, as reviews do: one message moves a thread's
 *  tallies, its place in the list, trending and a profile at once. The thread
 *  being read is the exception: a long one is many parts, and one reaction
 *  shouldn't fetch them all again. */
export const useCommunityMutations = () => {
    const client = useQueryClient();
    const invalidate = () =>
        Promise.all([
            client.invalidateQueries({ queryKey: queryKeys.community.all }),
            // A patch notes entry is only sendable once it is in this list.
            client.invalidateQueries({ queryKey: queryKeys.admin.patchNotes }),
        ]);
    /** Changes the message in the threads loaded, and refetches the rest. */
    const changeThreads = (change: (parts: ThreadParts) => ThreadParts) => {
        const threads = { queryKey: queryKeys.community.anyThread };
        client.setQueriesData<ThreadParts>(
            threads,
            (parts) => parts && change(parts)
        );
        return Promise.all([
            client.invalidateQueries({ ...threads, type: "inactive" }),
            client.invalidateQueries({
                queryKey: queryKeys.community.all,
                predicate: ({ queryKey }) => queryKey[1] !== "thread",
            }),
            client.invalidateQueries({ queryKey: queryKeys.admin.patchNotes }),
        ]);
    };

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
            onSuccess: (message, { threadId }) =>
                changeThreads((parts) =>
                    parts.pages[0]?.thread.id === threadId
                        ? addMessage(parts, message)
                        : parts
                ),
        }),
        edit: useMutation({
            mutationFn: ({
                messageId,
                body,
            }: {
                messageId: number;
                body: RichTextDoc;
            }) => editMessage(messageId, body),
            onSuccess: (edited, { messageId }) =>
                changeThreads((parts) =>
                    changeMessage(parts, messageId, (m) => ({
                        ...edited,
                        // An edit's answer comes without them.
                        replies: m.replies,
                    }))
                ),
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
            onSuccess: (_, messageId) =>
                changeThreads((parts) => removeMessage(parts, messageId)),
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
            onSuccess: (state, { messageId }) =>
                changeThreads((parts) =>
                    changeMessage(parts, messageId, (m) => ({
                        ...m,
                        ...state,
                    }))
                ),
        }),
    };
};
