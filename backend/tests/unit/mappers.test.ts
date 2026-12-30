import { describe, expect, it } from "vitest";
import { igdbSized, isIgdbImage } from "@playrates/shared";
import {
  isOnline,
  toProfileVisibility,
  toProfile,
  toExportedPushDevice,
} from "../../src/modules/profiles/profiles.mapper.js";
import {
  toGameLog,
  toGameLogRow,
  toGameLogWithGame,
} from "../../src/modules/game-logs/gameLogs.mapper.js";
import { toGame } from "../../src/modules/games/games.mapper.js";
import { toReview } from "../../src/modules/reviews/reviews.mapper.js";
import { orderPair } from "../../src/modules/friends/friends.repository.js";
import { toNotification } from "../../src/modules/notifications/notifications.mapper.js";
import { relationFor } from "@playrates/shared";
import {
  buildGame,
  buildGameLog,
  buildNotification,
  buildProfile,
  buildReview,
} from "../helpers/fixtures.js";

describe("profile mapper", () => {
  it("maps snake_case columns to the camelCase API shape", () => {
    const profile = toProfile(
      buildProfile({ avatar_url: "https://x.test/a.png", bio: "hi" }),
    );

    expect(profile).toMatchObject({
      username: "devuser",
      bio: "hi",
      avatarUrl: "https://x.test/a.png",
    });
  });

  it("never exposes a password or email field", () => {
    const profile = toProfile(buildProfile());

    expect(profile).not.toHaveProperty("password");
    expect(profile).not.toHaveProperty("email");
  });

  it("reads back who can see the games", () => {
    expect(toProfileVisibility("friends")).toBe("friends");
  });

  /* The opposite of the accent's fallback: guessing wrong here shows
     someone's games to people they chose to hide them from. */
  it("hides the games when the value is not one it knows", () => {
    expect(toProfileVisibility("secret")).toBe("private");
    expect(toProfileVisibility(undefined)).toBe("private");
  });

  describe("online derivation", () => {
    const now = Date.parse("2026-01-01T12:00:00.000Z");

    it("is online just inside the window", () => {
      expect(isOnline("2026-01-01T11:56:00.000Z", now)).toBe(true);
    });

    it("is offline just outside the window", () => {
      expect(isOnline("2026-01-01T11:54:00.000Z", now)).toBe(false);
    });
  });
});

describe("game log mapper", () => {
  it("exposes the log id as `id` and the game id as `gameId`", () => {
    const log = toGameLog(buildGameLog({ id: 42, game_id: 7 }));

    expect(log.id).toBe(42);
    expect(log.gameId).toBe(7);
  });

  it("returns numeric ratings as numbers, not strings", () => {
    // Postgres numeric can arrive as a string depending on the driver
    const log = toGameLog(
      buildGameLog({ rating: "9.25" as unknown as number }),
    );

    expect(log.rating).toBe(9.25);
    expect(typeof log.rating).toBe("number");
  });

  it("keeps playedStatus for a played game", () => {
    const row = toGameLogRow({
      status: "played",
      playedStatus: "mastered",
    });

    expect(row.played_status).toBe("mastered");
  });

  it("clears playedStatus for any other status", () => {
    for (const status of ["playing", "backlog", "wishlist"] as const) {
      const row = toGameLogRow({ status, playedStatus: "finished" });
      expect(row.played_status).toBeNull();
    }
  });

  it("keeps hype on a backlog log, and lets it go as the log moves on", () => {
    expect(toGameLogRow({ status: "backlog", hype: 4 }).hype).toBe(4);
    for (const status of ["played", "playing", "wishlist"] as const) {
      expect(toGameLogRow({ status, hype: 4 }).hype).toBeNull();
    }
  });

  // A tab from before hype saves the whole log without it.
  it("leaves hype alone when a backlog log is saved without it", () => {
    expect(toGameLogRow({ status: "backlog" })).not.toHaveProperty("hype");
  });

  it("only writes the fields that were provided", () => {
    const row = toGameLogRow({ rating: 5 });

    expect(row).toHaveProperty("rating", 5);
    expect(row).not.toHaveProperty("hours_played");
    expect(row).not.toHaveProperty("platform_slug");
  });

  it("writes an explicit null when a field is cleared", () => {
    const row = toGameLogRow({ rating: null });

    expect(row.rating).toBeNull();
  });

  it("clears every optional field it is handed a null for", () => {
    const row = toGameLogRow({
      hoursPlayed: null,
      hoursToBeat: null,
      startDate: null,
      finishDate: null,
      platform: null,
      achievementsTotal: null,
      achievementsCompleted: null,
    });

    expect(row).toEqual({
      hours_played: null,
      hours_to_beat: null,
      start_date: null,
      finish_date: null,
      platform_slug: null,
      achievements_total: null,
      achievements_completed: null,
    });
  });

  it("carries every optional field through when it has a value", () => {
    const row = toGameLogRow({
      hoursPlayed: 52.5,
      hoursToBeat: 40,
      startDate: "2026-01-02",
      finishDate: "2026-02-11",
      platform: "steam",
      achievementsTotal: 52,
      achievementsCompleted: 46,
    });

    expect(row).toEqual({
      hours_played: 52.5,
      hours_to_beat: 40,
      start_date: "2026-01-02",
      finish_date: "2026-02-11",
      platform_slug: "steam",
      achievements_total: 52,
      achievements_completed: 46,
    });
  });

  it("clears playedStatus when the status moves away from played", () => {
    expect(toGameLogRow({ status: "backlog" }).played_status).toBeNull();
  });

  it("leaves playedStatus alone when neither field is in the patch", () => {
    expect(toGameLogRow({ rating: 8 })).not.toHaveProperty("played_status");
  });

  it("reads nulls off a bare row rather than guessing at defaults", () => {
    const log = toGameLog(
      buildGameLog({
        rating: null,
        hours_played: null,
        hours_to_beat: null,
        played_status: null,
      }),
    );

    expect(log.rating).toBeNull();
    expect(log.hoursPlayed).toBeNull();
    expect(log.hoursToBeat).toBeNull();
    expect(log.playedStatus).toBeNull();
  });
});

describe("game log with embedded game", () => {
  it("carries the game, so a tile needs no follow-up request", () => {
    const log = toGameLogWithGame({
      ...buildGameLog({ game_id: 7 }),
      game: { ...buildGame({ id: 7, title: "Hollow Knight" }) },
    });

    expect(log.game?.id).toBe(7);
    expect(log.game?.title).toBe("Hollow Knight");
  });

  it("carries the age ratings, which decide whose art can be shown", () => {
    const log = toGameLogWithGame({
      ...buildGameLog({ game_id: 7 }),
      game: buildGame({ id: 7, esrb_rating: "Teen", pegi_rating: "16" }),
    });

    expect(log.game).toMatchObject({ esrbRating: "Teen", pegiRating: "16" });
  });

  it("leaves the game null when the join found nothing", () => {
    expect(toGameLogWithGame(buildGameLog()).game).toBeNull();
    expect(
      toGameLogWithGame({ ...buildGameLog(), game: null }).game,
    ).toBeNull();
  });
});

describe("game mapper", () => {
  it("gives tiles the portrait cover and backdrops the wide art", () => {
    const game = toGame(
      buildGame({
        box_art_url: "https://example.test/box.jpg",
        cover_url: "https://example.test/art.jpg",
      }),
    );

    expect(game.coverUrl).toBe("https://example.test/box.jpg");
    expect(game.artworkUrl).toBe("https://example.test/art.jpg");
  });

  it("puts the banner behind the page where a game has one", () => {
    const game = toGame(
      buildGame({
        cover_url: "https://example.test/logo.jpg",
        banner_url: "https://example.test/scene.jpg",
      }),
    );

    expect(game.artworkUrl).toBe("https://example.test/scene.jpg");
  });

  it("flattens the joined platforms into slugs", () => {
    const game = toGame({
      ...buildGame(),
      game_platforms: [{ platform_slug: "steam" }, { platform_slug: "xbox" }],
    });

    expect(game.platforms).toEqual(["steam", "xbox"]);
  });

  it("defaults to an empty platform list when the join is absent", () => {
    const game = toGame({ ...buildGame(), game_platforms: null });

    expect(game.platforms).toEqual([]);
  });

  it("maps the trending and sexual-content flags", () => {
    const game = toGame({
      ...buildGame({ is_trending: true, has_sexual_content: true }),
    });

    expect(game.isTrending).toBe(true);
    expect(game.hasSexualContent).toBe(true);
  });
});

describe("review mapper", () => {
  it("carries the formatted body beside the plain one", () => {
    const doc = {
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text: "Hi" }] }],
    };
    const review = toReview(buildReview({ body: "Hi", rich_body: doc }));
    expect(review.body).toBe("Hi");
    expect(review.richBody).toEqual(doc);
  });

  it("gives a review written as plain text no formatted body", () => {
    expect(toReview(buildReview()).richBody).toBeNull();
    // A row read before the column existed.
    const { rich_body: _, ...old } = buildReview();
    expect(toReview(old as ReturnType<typeof buildReview>).richBody).toBeNull();
  });
});

describe("friendship pair ordering", () => {
  it("produces the same canonical pair whichever way round it is given", () => {
    expect(orderPair("b", "a")).toEqual(["a", "b"]);
    expect(orderPair("a", "b")).toEqual(["a", "b"]);
  });
});

describe("friend relation", () => {
  it("reads as friends once accepted, from either side", () => {
    expect(relationFor("accepted", "a", "a")).toBe("friend");
    expect(relationFor("accepted", "a", "b")).toBe("friend");
  });

  it("distinguishes sent from received while pending", () => {
    expect(relationFor("pending", "a", "a")).toBe("request-sent");
    expect(relationFor("pending", "a", "b")).toBe("request-received");
  });
});

describe("notification mapper", () => {
  const actor = {
    id: "actor-1",
    username: "devuser",
    avatar_url: null,
    accent: "indigo",
    bio: "",
    last_seen_at: new Date().toISOString(),
  };

  it("maps a welcome notification", () => {
    const mapped = toNotification(buildNotification(), () => null);

    expect(mapped).toMatchObject({ kind: "welcome", readAt: null });
  });

  it("embeds the actor and the relation on a friend request", () => {
    const mapped = toNotification(
      { ...buildNotification({ kind: "friend_request" }), actor },
      () => "request-received",
    );

    expect(mapped).toMatchObject({
      kind: "friend_request",
      relation: "request-received",
      actor: { username: "devuser" },
    });
  });

  it("embeds the sender on a gift, and does without once they're gone", () => {
    const data = { username: "devuser", item: "frame_neon" };
    expect(
      toNotification(
        { ...buildNotification({ kind: "gift_received", data }), actor },
        () => null,
      ),
    ).toMatchObject({ actor: { username: "devuser" } });
    expect(
      toNotification(
        buildNotification({ kind: "gift_received", data }),
        () => null,
      ),
    ).toMatchObject({ kind: "gift_received", actor: null });
  });

  it("hands an event announcement over as an update marked as an event, for tabs that predate it", () => {
    const data = {
      tone: "event",
      title: "The Game Awards 2026: the nominees are in",
      body: "Make your picks.",
      link: "/events/the-game-awards-2026",
    };
    expect(
      toNotification(
        buildNotification({ kind: "announcement", data }),
        () => null,
      ),
    ).toMatchObject({ kind: "announcement", tone: "update", event: true });
    expect(
      toNotification(
        buildNotification({
          kind: "announcement",
          data: { ...data, tone: "warning" },
        }),
        () => null,
      ),
    ).not.toHaveProperty("event");
  });

  it("embeds the friend who got going, while they have an account", () => {
    const data = { username: "devuser", xp: 250, tokens: 50 };
    expect(
      toNotification(
        { ...buildNotification({ kind: "referral_active", data }), actor },
        () => null,
      ),
    ).toMatchObject({ actor: { username: "devuser" } });
  });

  it("reads a streak nudge with no shield as none, and a task's period strictly", () => {
    expect(
      toNotification(
        buildNotification({
          kind: "streak_at_risk",
          data: { weeks: 2, endsAt: "2026-11-02T00:00:00.000Z" },
        }),
        () => null,
      ),
    ).toMatchObject({ kind: "streak_at_risk", shield: false });
    expect(
      toNotification(
        buildNotification({
          kind: "task_nearly_done",
          data: {
            period: "year",
            quest: "w_rate3",
            label: "Rate 3 games",
            count: 2,
            target: 3,
            endsAt: "2026-11-02T00:00:00.000Z",
          },
        }),
        () => null,
      ).kind,
    ).toBe("unknown");
  });

  it("embeds the actor on an accepted request", () => {
    const mapped = toNotification(
      { ...buildNotification({ kind: "friend_accepted" }), actor },
      () => null,
    );

    expect(mapped).toMatchObject({
      kind: "friend_accepted",
      actor: { username: "devuser" },
    });
  });

  /* A client one deploy behind the API should render a plain row rather than
     throw on a kind it has never heard of. */
  it("falls back to unknown for a kind it does not handle", () => {
    const mapped = toNotification(
      buildNotification({ kind: "badge_earned" }),
      () => null,
    );

    expect(mapped.kind).toBe("unknown");
  });

  it("falls back to unknown when the actor has gone", () => {
    const mapped = toNotification(
      buildNotification({ kind: "friend_request", actor_id: null }),
      () => null,
    );

    expect(mapped.kind).toBe("unknown");
  });
  it("maps a community reply with its thread and the replier", () => {
    const mapped = toNotification(
      {
        ...buildNotification({
          kind: "community_reply",
          data: {
            threadId: 4,
            threadTitle: "Best boss?",
            messageId: 9,
            excerpt: "Radiance",
          },
        }),
        actor,
      },
      () => null,
    );

    expect(mapped).toMatchObject({
      kind: "community_reply",
      threadId: 4,
      messageId: 9,
      excerpt: "Radiance",
      actor: { username: "devuser" },
    });
  });

  it("maps thread activity, never counting below one", () => {
    const mapped = toNotification(
      buildNotification({
        kind: "community_thread_activity",
        data: { threadId: 4, threadTitle: "Best boss?", count: 0 },
      }),
      () => null,
    );

    expect(mapped).toMatchObject({
      kind: "community_thread_activity",
      count: 1,
      gameTitle: null,
      coverUrl: null,
    });
  });

  it("falls back to unknown when a community row is missing its thread", () => {
    const reply = toNotification(
      { ...buildNotification({ kind: "community_reply", data: {} }), actor },
      () => null,
    );
    const activity = toNotification(
      buildNotification({
        kind: "community_thread_activity",
        data: { threadId: "4" },
      }),
      () => null,
    );

    expect(reply.kind).toBe("unknown");
    expect(activity.kind).toBe("unknown");
  });

  it("maps both upvote milestones, and refuses one without its subject", () => {
    const message = toNotification(
      buildNotification({
        kind: "community_upvote_milestone",
        data: {
          threadId: 4,
          threadTitle: "Best boss?",
          messageId: 9,
          milestone: 10,
        },
      }),
      () => null,
    );
    const review = toNotification(
      buildNotification({
        kind: "review_upvote_milestone",
        data: { reviewId: 3, gameId: 1, gameTitle: "Journey", milestone: 5 },
      }),
      () => null,
    );
    const broken = toNotification(
      buildNotification({
        kind: "review_upvote_milestone",
        data: { reviewId: 3 },
      }),
      () => null,
    );

    expect(message).toMatchObject({
      kind: "community_upvote_milestone",
      milestone: 10,
      excerpt: "",
    });
    expect(review).toMatchObject({
      kind: "review_upvote_milestone",
      coverUrl: null,
    });
    expect(broken.kind).toBe("unknown");
  });

  /* Each kind from progress and lists, whole and with its data missing. */
  it.each([
    [
      "list_upvote_milestone",
      { listId: 2, listName: "Cosy", username: "devuser", milestone: 5 },
      { listId: 2, listName: "Cosy", milestone: 5 },
    ],
    ["referral_joined", { username: "newbie" }, { username: "newbie" }],
    [
      "gift_received",
      { username: "frienduser", item: "frame_neon" },
      { username: "frienduser", item: "frame_neon" },
    ],
    [
      "gaming_25_love_milestone",
      { username: "devuser", milestone: 10 },
      { username: "devuser", milestone: 10 },
    ],
    [
      "referral_active",
      { username: "newbie", xp: 250, tokens: 50 },
      { username: "newbie", xp: 250, tokens: 50, actor: null },
    ],
    [
      "streak_at_risk",
      { weeks: 6, shield: true, endsAt: "2026-11-02T00:00:00.000Z" },
      { weeks: 6, shield: true, endsAt: "2026-11-02T00:00:00.000Z" },
    ],
    [
      "task_nearly_done",
      {
        period: "week",
        quest: "w_rate3",
        label: "Rate 3 games",
        count: 2,
        target: 3,
        xp: 45,
        tokens: 5,
        endsAt: "2026-11-02T00:00:00.000Z",
      },
      { period: "week", quest: "w_rate3", count: 2, target: 3, tokens: 5 },
    ],
    [
      "tasks_ending",
      {
        period: "month",
        done: 1,
        total: 3,
        endsAt: "2026-11-01T00:00:00.000Z",
      },
      { period: "month", done: 1, total: 3 },
    ],
    ["gaming_25_nudge", { games: 5 }, { games: 5 }],
    [
      "badge_earned",
      { badge: "finisher", metal: 2 },
      { badge: "finisher", metal: 2 },
    ],
    ["wrapped_ready", { year: 2026 }, { year: 2026 }],
    [
      "first_steps",
      { about: "rate", gameId: 7, gameTitle: "Celeste", coverUrl: null },
      { step: { about: "rate", gameId: 7, gameTitle: "Celeste" } },
    ],
    [
      "first_steps",
      {
        about: "wishlist",
        gameId: 7,
        gameTitle: "Celeste",
        releaseDate: "2027-01-12",
      },
      { step: { about: "wishlist", releaseDate: "2027-01-12" } },
    ],
    [
      "first_steps",
      { about: "spin", games: 8 },
      { step: { about: "spin", games: 8 } },
    ],
    ["first_steps", { about: "favourites" }, { step: { about: "favourites" } }],
  ])("maps %s, and refuses one without its data", (kind, data, expected) => {
    expect(
      toNotification(buildNotification({ kind, data }), () => null),
    ).toMatchObject({ kind, ...expected });
    expect(
      toNotification(buildNotification({ kind, data: {} }), () => null).kind,
    ).toBe("unknown");
  });
});

describe("igdbSized", () => {
  const cover =
    "https://images.igdb.com/igdb/image/upload/t_cover_big_2x/co1x.jpg";

  it("asks IGDB for the same picture at another size", () => {
    expect(igdbSized(cover, "cover_small")).toBe(
      "https://images.igdb.com/igdb/image/upload/t_cover_small/co1x.jpg",
    );
  });

  it("leaves a picture from anywhere else as it is", () => {
    const elsewhere = "https://cdn.example.test/t_cover_big/x.jpg";
    expect(isIgdbImage(elsewhere)).toBe(false);
    expect(igdbSized(elsewhere, "cover_small")).toBe(elsewhere);
  });
});

describe("toExportedPushDevice", () => {
  it("keeps the push service's host and drops the path that reaches the device", () => {
    expect(
      toExportedPushDevice({
        endpoint: "https://updates.push.services.mozilla.com/wpush/v2/abc",
        user_agent: null,
        created_at: "2026-10-30T09:00:00.000Z",
      }),
    ).toEqual({
      endpoint_host: "updates.push.services.mozilla.com",
      user_agent: null,
      created_at: "2026-10-30T09:00:00.000Z",
    });
  });
});
