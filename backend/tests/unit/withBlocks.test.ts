import { describe, expect, it } from "vitest";
import { withBlocks } from "../../src/modules/friends/withBlocks.js";
import type {
  NotificationDraft,
  NotificationsRepository,
} from "../../src/modules/notifications/notifications.repository.js";

const A = "a";
const B = "b";
const C = "c";

const recorder = () => {
  const raised: NotificationDraft[] = [];
  const repo = {
    async raise(draft: NotificationDraft) {
      raised.push(draft);
    },
    async raiseOnce(drafts: NotificationDraft[]) {
      raised.push(...drafts);
      return drafts;
    },
  } as unknown as NotificationsRepository;
  return { raised, repo };
};

const blocks = {
  between: async (x: string, y: string) =>
    [x, y].sort().join() === [A, B].join(),
};

describe("withBlocks", () => {
  it("drops a notification from someone blocked, either way round", async () => {
    const { raised, repo } = recorder();
    const wrapped = withBlocks(repo, blocks);
    await wrapped.raise({ userId: A, actorId: B, kind: "community_reply" });
    await wrapped.raise({ userId: B, actorId: A, kind: "friend_request" });
    expect(raised).toHaveLength(0);
  });

  it("passes on everyone else's, and those with no one behind them", async () => {
    const { raised, repo } = recorder();
    const wrapped = withBlocks(repo, blocks);
    await wrapped.raise({ userId: A, actorId: C, kind: "community_reply" });
    await wrapped.raise({ userId: A, kind: "community_reply" });
    expect(raised).toHaveLength(2);
  });

  it("keeps only the allowed ones of a batch", async () => {
    const { raised, repo } = recorder();
    const wrapped = withBlocks(repo, blocks);
    const kept = await wrapped.raiseOnce([
      { userId: A, actorId: B, kind: "community_reply" },
      { userId: A, actorId: C, kind: "community_reply" },
    ]);
    expect(kept.map((d) => d.actorId)).toEqual([C]);
    expect(raised).toHaveLength(1);
    expect(
      await withBlocks(repo, blocks).raiseOnce([
        { userId: B, actorId: A, kind: "community_reply" },
      ]),
    ).toEqual([]);
  });
});
