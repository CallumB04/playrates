import { describe, expect, it } from "vitest";
import {
  BooleanQuerySchema,
  CreateGameRequestSchema,
  CreateThreadInputSchema,
  GameLogInputSchema,
  GAME_PAGE_MAX,
  EmailPrefsPatchSchema,
  GameQuerySchema,
  OFFERED_EMAIL_CATEGORIES,
  PaginationSchema,
  resolveEmailPrefs,
  ReviewInputSchema,
  UpdateProfileSchema,
  UsernameSchema,
} from "@playrates/shared";
import { toRange } from "../../src/lib/pagination.js";
import {
  canSeeProfile,
  cleanBreakdown,
  RatingBreakdownSchema,
  overallRating,
} from "@playrates/shared";

describe("boolean query parameters", () => {
  /**
   * z.coerce.boolean() runs Boolean(value), so every non-empty string is
   * true — meaning "?includeAdult=false" would have parsed as true. This is
   * the regression test for that.
   */
  it('parses the string "false" as false', () => {
    expect(BooleanQuerySchema.parse("false")).toBe(false);
    expect(BooleanQuerySchema.parse("0")).toBe(false);
  });

  it('parses the string "true" as true', () => {
    expect(BooleanQuerySchema.parse("true")).toBe(true);
    expect(BooleanQuerySchema.parse("1")).toBe(true);
  });

  it("rejects anything else rather than guessing", () => {
    expect(() => BooleanQuerySchema.parse("yes")).toThrow();
  });

  it("applies through the games query schema", () => {
    const parsed = GameQuerySchema.parse({ excludeLogged: "true" });
    expect(parsed.excludeLogged).toBe(true);
  });
});

describe("pagination", () => {
  it("defaults to the first page", () => {
    expect(PaginationSchema.parse({})).toEqual({ page: 1, limit: 25 });
  });

  it("caps the page size so a caller cannot request the whole table", () => {
    expect(() => PaginationSchema.parse({ limit: 500 })).toThrow();
  });

  /* The library's last page was past the 1000 every other list stops at,
     so asking for it was refused and the page said nothing matched. */
  it("lets the library reach its last page, past where other lists stop", () => {
    expect(() => PaginationSchema.parse({ page: 4064 })).toThrow();
    expect(GameQuerySchema.parse({ page: 8127, limit: 12 }).page).toBe(8127);
    expect(() => GameQuerySchema.parse({ page: GAME_PAGE_MAX + 1 })).toThrow();
  });

  it("converts a page and limit into an inclusive range", () => {
    expect(toRange({ page: 1, limit: 25 })).toEqual({ from: 0, to: 24 });
    expect(toRange({ page: 3, limit: 10 })).toEqual({ from: 20, to: 29 });
  });
});

describe("game log input", () => {
  it("accepts a rating on the 0.5 step", () => {
    for (const rating of [0.5, 6.5, 8.5, 10]) {
      expect(() =>
        GameLogInputSchema.parse({ status: "played", rating }),
      ).not.toThrow();
    }
  });

  /* Zero is the absence of a rating, not the bottom of the scale, and null
     already says that. */
  it("rejects a zero, and takes a null for not rated", () => {
    expect(() =>
      GameLogInputSchema.parse({ status: "played", rating: 0 }),
    ).toThrow();
    expect(() =>
      GameLogInputSchema.parse({ status: "played", rating: null }),
    ).not.toThrow();
  });

  /* Quarter points were the old scale. They are now off-step, which is what
     the migration rounded the existing logs onto. */
  it("rejects a rating off the step", () => {
    for (const rating of [6.3, 6.25, 8.75]) {
      expect(() =>
        GameLogInputSchema.parse({ status: "played", rating }),
      ).toThrow();
    }
  });

  it("rejects a rating outside 0.5-10", () => {
    for (const rating of [11, -0.5]) {
      expect(() =>
        GameLogInputSchema.parse({ status: "played", rating }),
      ).toThrow();
    }
  });

  it("rejects an unknown status", () => {
    expect(() => GameLogInputSchema.parse({ status: "abandoned" })).toThrow();
  });

  it("rejects unknown keys rather than ignoring them", () => {
    expect(() =>
      GameLogInputSchema.parse({ status: "played", userId: "someone-else" }),
    ).toThrow();
  });

  it("rejects a malformed date", () => {
    expect(() =>
      GameLogInputSchema.parse({
        status: "played",
        startDate: "10/05/2024",
      }),
    ).toThrow();
  });
});

describe("profile input", () => {
  it("accepts a valid username", () => {
    expect(() => UsernameSchema.parse("Callum_04")).not.toThrow();
  });

  it("rejects usernames with spaces or symbols", () => {
    expect(() => UsernameSchema.parse("call um")).toThrow();
    expect(() => UsernameSchema.parse("callum!")).toThrow();
  });

  it("rejects usernames outside the length bounds", () => {
    expect(() => UsernameSchema.parse("ab")).toThrow();
    expect(() => UsernameSchema.parse("a".repeat(25))).toThrow();
  });

  /** The mass-assignment guard. */
  it("rejects fields that are not user-editable", () => {
    expect(() => UpdateProfileSchema.parse({ id: "x" })).toThrow();
    expect(() => UpdateProfileSchema.parse({ password: "x" })).toThrow();
    expect(() => UpdateProfileSchema.parse({ email: "x@y.test" })).toThrow();
  });

  /* A picture is uploaded to, and cleared through, /profiles/me/avatar. If
     avatarUrl were editable here, anyone could wear any URL on the web. */
  it("will not take a picture URL", () => {
    expect(() =>
      UpdateProfileSchema.parse({ avatarUrl: "https://example.com/a.png" }),
    ).toThrow();
    expect(() => UpdateProfileSchema.parse({ avatarUrl: null })).toThrow();
  });
});

describe("review input", () => {
  it("defaults to public", () => {
    expect(ReviewInputSchema.parse({ body: "good" }).isPublic).toBe(true);
  });

  it("trims and rejects a whitespace-only body", () => {
    expect(() => ReviewInputSchema.parse({ body: "   " })).toThrow();
  });
});

describe("canSeeProfile", () => {
  const stranger = { isOwner: false, isFriend: false };
  const friend = { isOwner: false, isFriend: true };
  const owner = { isOwner: true, isFriend: false };

  it("shows everyone's games to anyone", () => {
    expect(canSeeProfile("everyone", stranger)).toBe(true);
  });

  it("shows friends-only games to friends alone", () => {
    expect(canSeeProfile("friends", friend)).toBe(true);
    expect(canSeeProfile("friends", stranger)).toBe(false);
  });

  it("shows private games to no one but their owner", () => {
    expect(canSeeProfile("private", friend)).toBe(false);
    expect(canSeeProfile("private", owner)).toBe(true);
  });
});

describe("resolveEmailPrefs", () => {
  it("starts each category at its default", () => {
    expect(resolveEmailPrefs({})).toMatchObject({
      all: true,
      replies: true,
      news: true,
      reminders: false,
    });
  });

  it("keeps what was chosen, either way", () => {
    expect(
      resolveEmailPrefs({ reminders: true, replies: false }),
    ).toMatchObject({ reminders: true, replies: false });
  });

  it("reads anything but a boolean as the default", () => {
    expect(resolveEmailPrefs({ reminders: "yes", news: null })).toMatchObject({
      reminders: false,
      news: true,
    });
  });
});

describe("the retired weekly digest", () => {
  it("is no longer offered as a switch", () => {
    expect(OFFERED_EMAIL_CATEGORIES.map((c) => c.key)).not.toContain("digest");
  });

  it("is still accepted from an old Settings tab", () => {
    expect(EmailPrefsPatchSchema.safeParse({ digest: false }).success).toBe(
      true,
    );
  });
});

describe("an advanced rating", () => {
  const all = { gameplay: 9, story: 8, art: 7, soundtrack: 6, characters: 8 };

  it("makes the five scores' mean, to the nearest half point", () => {
    expect(overallRating(all)).toBe(7.5);
    expect(overallRating({ ...all, gameplay: 10, story: 10 })).toBe(8);
    expect(
      overallRating({
        gameplay: 1,
        story: 1,
        art: 1,
        soundtrack: 1,
        characters: 1,
      }),
    ).toBe(1);
  });

  it("is none until all five are scored", () => {
    expect(overallRating({ gameplay: 9, story: 8 })).toBeNull();
    expect(cleanBreakdown({ ...all, story: undefined })).toBeNull();
    expect(cleanBreakdown({})).toBeNull();
    expect(cleanBreakdown(null)).toBeNull();
    expect(cleanBreakdown(all)).toEqual(all);
  });

  it("is none with a score off the scale or not whole", () => {
    expect(cleanBreakdown({ ...all, art: 11 })).toBeNull();
    expect(cleanBreakdown({ ...all, art: 7.5 })).toBeNull();
  });

  it("is refused by the API part-filled, or with a category it doesn't know", () => {
    expect(RatingBreakdownSchema.safeParse(all).success).toBe(true);
    expect(
      RatingBreakdownSchema.safeParse({ gameplay: 9, story: 8 }).success,
    ).toBe(false);
    expect(
      RatingBreakdownSchema.safeParse({ ...all, graphics: 8 }).success,
    ).toBe(false);
  });
});

describe("a game request", () => {
  it("trims the title and leaves the note optional", () => {
    expect(CreateGameRequestSchema.parse({ title: "  Frostpunk 2 " })).toEqual({
      title: "Frostpunk 2",
    });
  });

  it("refuses a blank title, a long one and a long note", () => {
    expect(CreateGameRequestSchema.safeParse({ title: "  " }).success).toBe(
      false,
    );
    expect(
      CreateGameRequestSchema.safeParse({ title: "x".repeat(121) }).success,
    ).toBe(false);
    expect(
      CreateGameRequestSchema.safeParse({
        title: "Wordle",
        note: "x".repeat(501),
      }).success,
    ).toBe(false);
  });
});

describe("a thread's subject", () => {
  const thread = (subject: unknown) =>
    CreateThreadInputSchema.safeParse({
      subject,
      title: "Hello there",
      body: {
        type: "doc",
        content: [
          { type: "paragraph", content: [{ type: "text", text: "Hi" }] },
        ],
      },
    }).success;

  it("is a game or one of the topics", () => {
    expect(thread({ kind: "game", gameId: 1 })).toBe(true);
    expect(thread({ kind: "topic", topic: "parents" })).toBe(true);
  });

  it("is never the patch notes, an unknown topic or both at once", () => {
    expect(thread({ kind: "patch_notes" })).toBe(false);
    expect(thread({ kind: "topic", topic: "politics" })).toBe(false);
    expect(thread({ kind: "topic", topic: "general", gameId: 1 })).toBe(false);
  });
});
