import { describe, expect, it } from "vitest";
import { eventEmail } from "../../src/modules/email/email.events.js";
import type { EmailLinks } from "../../src/modules/email/email.templates.js";

const links: EmailLinks = {
  site: "https://playrates.test",
  unsubscribe: "https://playrates.test/unsubscribe?t=x",
  settings: "https://playrates.test/settings?section=emails",
};
const me = { username: "callum", avatar_url: null };
const ana = { username: "ana", avatar_url: null };

describe("eventEmail for the newer kinds", () => {
  it("needs an actor for an accepted request", () => {
    expect(eventEmail("friend_accepted", {}, me, null, links)).toBeNull();
    expect(eventEmail("friend_accepted", {}, me, ana, links)?.subject).toBe(
      "ana accepted your friend request",
    );
  });

  it.each([
    [
      "community_upvote_milestone",
      { threadId: 1, messageId: 2, threadTitle: "Best RPG", milestone: 5 },
      "5 reactions on your message in Best RPG",
    ],
    [
      "review_upvote_milestone",
      { gameId: 1, reviewId: 2, gameTitle: "Hades", milestone: 10 },
      "10 reactions on your review of Hades",
    ],
    [
      "list_upvote_milestone",
      { listId: 3, listName: "Cosy", milestone: 20 },
      "20 loves on your list Cosy",
    ],
    [
      "gaming_25_love_milestone",
      { milestone: 50 },
      "50 loves on your Gaming 25",
    ],
  ] as const)("says what %s reached", (kind, data, subject) => {
    const email = eventEmail(kind, data, me, null, links);
    expect(email?.subject).toBe(subject);
  });

  it("falls back to the owner's name for a list or Gaming 25 link", () => {
    expect(
      eventEmail(
        "list_upvote_milestone",
        { listId: 3, listName: "Cosy", milestone: 5 },
        me,
        null,
        links,
      )?.text,
    ).toContain("/user/callum/lists/3");
    expect(
      eventEmail("gaming_25_love_milestone", { milestone: 5 }, me, null, links)
        ?.text,
    ).toContain("/user/callum/gaming-25");
  });

  it.each([
    ["community_upvote_milestone", { threadId: 1, milestone: 5 }],
    ["review_upvote_milestone", { gameId: 1, milestone: 5 }],
    ["list_upvote_milestone", { listId: 1, milestone: 5 }],
    ["gaming_25_love_milestone", {}],
  ] as const)("sends nothing for %s missing what it needs", (kind, data) => {
    expect(eventEmail(kind, data, me, null, links)).toBeNull();
  });

  it("sends no email of its own for Wrapped: the year's broadcast is the email", () => {
    expect(
      eventEmail("wrapped_ready", { year: 2026 }, me, null, links),
    ).toBeNull();
  });

  it("sends nothing for a kind with no email", () => {
    for (const kind of [
      "announcement",
      "tasks_ending",
      "streak_at_risk",
      "referral_joined",
      "feedback_ask",
      "first_steps",
    ] as const)
      expect(eventEmail(kind, {}, me, null, links)).toBeNull();
  });
});
