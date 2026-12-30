import { describe, expect, it } from "vitest";
import { toNotification } from "../../src/modules/notifications/notifications.mapper.js";

const row = (kind: string, data: Record<string, unknown>) =>
  ({
    id: 1,
    user_id: "u",
    kind,
    actor_id: null,
    data,
    dedupe_key: null,
    read_at: null,
    archived_at: null,
    created_at: "2027-01-01T00:00:00Z",
  }) as unknown as Parameters<typeof toNotification>[0];

const about = {
  slug: "100-users-giveaway",
  name: "100 users giveaway",
  drawPrize: 25,
  invitePrize: 20,
};
const of = (kind: string, data: Record<string, unknown> = {}) =>
  toNotification(row(kind, { ...about, ...data }), () => null);

describe("a giveaway's notifications", () => {
  it("carry what each one says", () => {
    expect(of("giveaway_started")).toMatchObject({
      kind: "giveaway_started",
      ...about,
    });
    expect(
      of("giveaway_friends", { count: 2, tickets: 5, names: ["ana", 7, "bo"] }),
    ).toMatchObject({ count: 2, tickets: 5, names: ["ana", "bo"] });
    expect(of("giveaway_friends", { count: 1, tickets: 2 })).toMatchObject({
      names: [],
    });
    expect(
      of("giveaway_ending", { days: 7, endsAt: "2027-01-27T20:00:00Z" }),
    ).toMatchObject({ kind: "giveaway_ending", days: 7 });
    expect(of("giveaway_results").kind).toBe("giveaway_results");
    expect(of("giveaway_won", { prize: "invites" })).toMatchObject({
      prize: "invites",
    });
    expect(of("giveaway_won")).toMatchObject({ prize: "draw" });
  });

  it("are unknown rather than broken when something is missing", () => {
    expect(of("giveaway_started", { slug: null }).kind).toBe("unknown");
    expect(of("giveaway_started", { name: null }).kind).toBe("unknown");
    expect(of("giveaway_started", { drawPrize: null }).kind).toBe("unknown");
    expect(of("giveaway_started", { invitePrize: null }).kind).toBe("unknown");
    expect(of("giveaway_friends", { count: 1 }).kind).toBe("unknown");
    expect(of("giveaway_friends", { tickets: 1 }).kind).toBe("unknown");
    expect(of("giveaway_ending", { days: 3 }).kind).toBe("unknown");
  });
});
