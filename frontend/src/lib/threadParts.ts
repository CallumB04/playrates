import type { InfiniteData } from "@tanstack/react-query";
import type { CommunityMessage, ThreadDetail } from "@playrates/shared";

/** Which part of a thread to ask for; the start of it, without one. */
export interface ThreadPart {
    after?: number;
    before?: number;
    around?: number;
}

/** A long thread as it's loaded: part by part, oldest first. */
export type ThreadParts = InfiniteData<ThreadDetail, ThreadPart>;

/** The parts as one thread. Each carries the opening message, so it's in
 *  every one of them, and shown once. */
export const joinParts = ({ pages }: ThreadParts): ThreadDetail => {
    const seen = new Set<number>();
    return {
        ...pages[0]!,
        nextAfter: pages.at(-1)!.nextAfter,
        messages: pages
            .flatMap((page) => page.messages)
            .filter((m) => !seen.has(m.id) && seen.add(m.id)),
    };
};

export const hasMessage = (
    { messages }: Pick<ThreadDetail, "messages">,
    id: number
): boolean =>
    messages.some((m) => m.id === id || m.replies.some((r) => r.id === id));

const withPages = (
    parts: ThreadParts,
    change: (page: ThreadDetail, index: number) => ThreadDetail
): ThreadParts => ({ ...parts, pages: parts.pages.map(change) });

/** Changes one message where it stands; the same parts if it isn't there. */
export const changeMessage = (
    parts: ThreadParts,
    id: number,
    change: (message: CommunityMessage) => CommunityMessage
): ThreadParts => {
    if (!parts.pages.some((page) => hasMessage(page, id))) return parts;
    return withPages(parts, (page) => ({
        ...page,
        messages: page.messages.map((m) =>
            m.id === id
                ? change(m)
                : {
                      ...m,
                      replies: m.replies.map((r) =>
                          r.id === id ? change(r) : r
                      ),
                  }
        ),
    }));
};

/** Takes a message out, as the API does: one with answers keeps its place. */
export const removeMessage = (parts: ThreadParts, id: number): ThreadParts =>
    withPages(parts, (page) => ({
        ...page,
        messages: page.messages.flatMap((m) => {
            if (m.id !== id)
                return [
                    { ...m, replies: m.replies.filter((r) => r.id !== id) },
                ];
            if (m.replies.length === 0) return [];
            return [
                {
                    ...m,
                    author: null,
                    body: null,
                    patchNote: null,
                    deleted: true,
                    canEdit: false,
                    canDelete: false,
                },
            ];
        }),
    }));

/** Puts a new message in its place: under the one it answers, or at the end
 *  where the end is loaded. Left out where it isn't. */
export const addMessage = (
    parts: ThreadParts,
    message: CommunityMessage
): ThreadParts => {
    if (hasMessage(joinParts(parts), message.id)) return parts;
    const last = parts.pages.length - 1;
    return withPages(parts, (page, i) => {
        if (message.parentId !== null)
            return {
                ...page,
                messages: page.messages.map((m) =>
                    m.id === message.parentId
                        ? { ...m, replies: [...m.replies, message] }
                        : m
                ),
            };
        return i === last && !page.nextAfter
            ? {
                  ...page,
                  // Someone else's can arrive after one posted later.
                  messages: [...page.messages, message].sort(
                      (a, b) =>
                          Date.parse(a.createdAt) - Date.parse(b.createdAt) ||
                          a.id - b.id
                  ),
              }
            : page;
    });
};

/** The thread's own facts (its counts, whether it's followed) from a newer
 *  answer, leaving the messages alone. */
export const freshenThread = (
    parts: ThreadParts,
    {
        thread,
        canPost,
        canDeleteThread,
        following,
    }: Omit<ThreadDetail, "messages">
): ThreadParts =>
    withPages(parts, (page) => ({
        ...page,
        thread,
        canPost,
        canDeleteThread,
        following,
    }));
