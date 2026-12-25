import { describe, expect, it } from "vitest";
import type { CommunityMessage, ThreadDetail } from "@playrates/shared";
import {
    addMessage,
    changeMessage,
    freshenThread,
    hasMessage,
    joinParts,
    removeMessage,
    type ThreadParts,
} from "./threadParts";

const message = (id: number, replies: CommunityMessage[] = [], parentId = 0) =>
    ({
        id,
        replies,
        parentId: parentId || null,
        body: { type: "doc" },
        isOpening: id === 1,
        createdAt: new Date(id * 1000).toISOString(),
    }) as unknown as CommunityMessage;

const page = (nextAfter: number | null, ...messages: CommunityMessage[]) =>
    ({
        thread: { id: 5, messageCount: 4 },
        messages: [message(1), ...messages],
        nextAfter,
    }) as unknown as ThreadDetail;

const parts = (): ThreadParts => ({
    pages: [
        page(3, message(2, [message(9, [], 2)]), message(3)),
        page(null, message(4), message(6)),
    ],
    pageParams: [{}, { after: 3 }],
});
const shown = (p: ThreadParts) =>
    joinParts(p).messages.map((m) => [m.id, ...m.replies.map((r) => r.id)]);

describe("a thread loaded in parts", () => {
    it("reads as one, its opening message shown once", () => {
        expect(shown(parts())).toEqual([[1], [2, 9], [3], [4], [6]]);
    });

    it("finds a message, or a reply to one", () => {
        expect(hasMessage(joinParts(parts()), 9)).toBe(true);
        expect(hasMessage(joinParts(parts()), 7)).toBe(false);
    });

    it("changes one message wherever it is, and nothing for one it lacks", () => {
        const before = parts();
        const change = (m: CommunityMessage) => ({ ...m, voteCount: 3 });
        const replies = joinParts(changeMessage(before, 9, change)).messages[1]!
            .replies;
        expect(replies[0]!.voteCount).toBe(3);
        const opening = changeMessage(before, 1, change);
        expect(opening.pages.map((p) => p.messages[0]!.voteCount)).toEqual([
            3, 3,
        ]);
        expect(changeMessage(before, 7, change)).toBe(before);
    });

    it("keeps a deleted message's place only while it has answers", () => {
        const removed = removeMessage(parts(), 2);
        expect(joinParts(removed).messages[1]).toMatchObject({
            deleted: true,
            body: null,
        });
        expect(shown(removeMessage(parts(), 9))[1]).toEqual([2]);
        expect(shown(removeMessage(parts(), 4))).toEqual([
            [1],
            [2, 9],
            [3],
            [6],
        ]);
    });

    it("puts a new message in order at the end, or under what it answers", () => {
        expect(shown(addMessage(parts(), message(5))).slice(-3)).toEqual([
            [4],
            [5],
            [6],
        ]);
        expect(shown(addMessage(parts(), message(10, [], 2)))[1]).toEqual([
            2, 9, 10,
        ]);
        const same = parts();
        expect(addMessage(same, message(6))).toBe(same);
    });

    it("leaves a new message out while the end isn't loaded", () => {
        const start = { pages: [parts().pages[0]!], pageParams: [{}] };
        expect(shown(addMessage(start, message(7)))).toEqual(shown(start));
    });

    it("takes the thread's newer counts without its messages", () => {
        const fresh = freshenThread(parts(), {
            ...page(null),
            thread: { id: 5, messageCount: 9 } as ThreadDetail["thread"],
            following: true,
        });
        expect(joinParts(fresh)).toMatchObject({
            following: true,
            thread: { messageCount: 9 },
        });
        expect(shown(fresh)).toEqual(shown(parts()));
    });
});
