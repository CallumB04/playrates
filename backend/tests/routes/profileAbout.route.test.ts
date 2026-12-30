import { describe, expect, it } from "vitest";
import request from "supertest";
import {
  authHeader,
  buildTestApp,
  USER_A,
  USER_B,
} from "../helpers/buildTestApp.js";
import {
  baseSeed,
  buildFriendship,
  buildProfile,
  buildReview,
  buildGameLog,
} from "../helpers/fixtures.js";

const STRANGER = "33333333-3333-3333-3333-333333333333";

const seed = (friends = false) => ({
  ...baseSeed(),
  profiles: [
    buildProfile({
      first_name: "Dev",
      pronouns: "they/them",
      discord: "devuser",
      location: "Leeds",
      // Hidden as an account from before the name showed by default.
      about_visibility: {
        firstName: "private",
        discord: "friends",
        location: "private",
      },
    }),
    buildProfile({ id: USER_B, username: "frienduser" }),
    buildProfile({ id: STRANGER, username: "stranger" }),
  ],
  friendships: friends ? [buildFriendship({ status: "accepted" })] : [],
});

const aboutAs = async (viewer: string | null, friends = false) => {
  const { app } = buildTestApp({ seed: seed(friends) });
  const req = request(app).get("/api/v1/profiles/devuser");
  const response = viewer
    ? await req.set("Authorization", authHeader(viewer))
    : await req;
  return response.body.about;
};

describe("a profile's About fields, by who is looking", () => {
  it("shows a stranger only what is public, and not a name kept hidden", async () => {
    expect(await aboutAs(null)).toEqual({ pronouns: "they/them" });
    expect(await aboutAs(STRANGER)).toEqual({ pronouns: "they/them" });
  });

  it("shows a first name to anyone when nothing says otherwise", async () => {
    const { app } = buildTestApp({
      seed: {
        ...baseSeed(),
        profiles: [buildProfile({ first_name: "Dev" })],
      },
    });
    const response = await request(app).get("/api/v1/profiles/devuser");
    expect(response.body.about).toEqual({ firstName: "Dev" });
  });

  it("keeps a first name off a private profile unless its owner shows it", async () => {
    const aboutWith = async (about_visibility: Record<string, string>) => {
      const { app } = buildTestApp({
        seed: {
          ...baseSeed(),
          profiles: [
            buildProfile({
              first_name: "Dev",
              profile_visibility: "private",
              about_visibility,
            }),
          ],
        },
      });
      return (await request(app).get("/api/v1/profiles/devuser")).body.about;
    };
    expect(await aboutWith({})).toEqual({});
    expect(await aboutWith({ firstName: "everyone" })).toEqual({
      firstName: "Dev",
    });
  });

  it("shows a friend the fields kept to friends too", async () => {
    expect(await aboutAs(USER_B, true)).toEqual({
      pronouns: "they/them",
      discord: "devuser",
    });
  });

  it("does not take a pending request for a friendship", async () => {
    const { app } = buildTestApp({
      seed: { ...seed(), friendships: [buildFriendship()] },
    });
    const response = await request(app)
      .get("/api/v1/profiles/devuser")
      .set("Authorization", authHeader(USER_B));
    expect(response.body.about).toEqual({ pronouns: "they/them" });
  });

  it("shows the owner everything, with each field's visibility", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const response = await request(app)
      .get("/api/v1/profiles/me")
      .set("Authorization", authHeader(USER_A));

    expect(response.body.about).toEqual({
      firstName: "Dev",
      pronouns: "they/them",
      discord: "devuser",
      location: "Leeds",
    });
    expect(response.body.aboutVisibility).toMatchObject({
      firstName: "private",
      discord: "friends",
      location: "private",
      website: "everyone",
    });
  });

  it("keeps a first name out of the profile and off its reviews", async () => {
    const { app } = buildTestApp({
      seed: {
        ...seed(),
        gameLogs: [buildGameLog()],
        reviews: [buildReview()],
      },
    });
    const profile = await request(app).get("/api/v1/profiles/devuser");
    const reviews = await request(app).get("/api/v1/games/1/reviews");

    expect(profile.body).not.toHaveProperty("firstName");
    expect(JSON.stringify(reviews.body)).not.toContain('"Dev"');
  });
});

describe("saving the About fields", () => {
  const patch = (body: object) => {
    const { app } = buildTestApp({ seed: baseSeed() });
    return request(app)
      .patch("/api/v1/profiles/me")
      .set("Authorization", authHeader(USER_A))
      .send(body);
  };

  it("saves them, a Steam name as the profile's address", async () => {
    const response = await patch({
      pronouns: "she/her",
      location: "Bristol",
      website: "https://example.com/me",
      discord: "dev.user",
      steam: "gaben",
    });

    expect(response.status).toBe(200);
    expect(response.body.about).toEqual({
      pronouns: "she/her",
      location: "Bristol",
      website: "https://example.com/me",
      discord: "dev.user",
      steam: "https://steamcommunity.com/id/gaben",
    });
  });

  it("clears a field given nothing", async () => {
    const { app } = buildTestApp({
      seed: { ...baseSeed(), profiles: [buildProfile({ pronouns: "he/him" })] },
    });
    const response = await request(app)
      .patch("/api/v1/profiles/me")
      .set("Authorization", authHeader(USER_A))
      .send({ pronouns: "" });
    expect(response.body.about).toEqual({});
  });

  it("refuses a link that isn't a web address, and a Steam one that isn't Steam's", async () => {
    for (const body of [
      { website: "javascript:alert(1)" },
      { website: "ftp://example.com" },
      { steam: "https://example.com/id/gaben" },
      { discord: "not a name!" },
      { pronouns: "x".repeat(31) },
    ]) {
      expect((await patch(body)).status, JSON.stringify(body)).toBe(422);
    }
  });

  it("changes the visibility of the fields named, and keeps the rest", async () => {
    const { app } = buildTestApp({
      seed: {
        ...baseSeed(),
        profiles: [buildProfile({ about_visibility: { discord: "friends" } })],
      },
    });
    const response = await request(app)
      .patch("/api/v1/profiles/me")
      .set("Authorization", authHeader(USER_A))
      .send({ aboutVisibility: { firstName: "everyone" } });

    expect(response.body.aboutVisibility).toMatchObject({
      firstName: "everyone",
      discord: "friends",
    });
  });
});

describe("age, joined and last seen, by who is looking", () => {
  const app = (overrides = {}, friends = false) =>
    buildTestApp({
      seed: {
        ...baseSeed(),
        profiles: [
          buildProfile({ birth_date: "1991-04-09", ...overrides }),
          buildProfile({ id: USER_B, username: "frienduser" }),
          buildProfile({ id: STRANGER, username: "stranger" }),
        ],
        friendships: friends ? [buildFriendship({ status: "accepted" })] : [],
      },
    }).app;
  const factsAs = async (built: ReturnType<typeof app>, viewer: string) =>
    (
      await request(built)
        .get("/api/v1/profiles/devuser")
        .set("Authorization", authHeader(viewer))
    ).body;

  it("keeps an age to friends by default, and never sends the birthday", async () => {
    const stranger = await factsAs(app(), STRANGER);
    expect(stranger.facts.age).toBeUndefined();
    expect(stranger.facts.joined).toBeDefined();
    const friend = await factsAs(app({}, true), USER_B);
    expect(friend.facts.age).toBeGreaterThan(30);
    expect(JSON.stringify(friend)).not.toContain("1991-04-09");
  });

  it("keeps the join date from a stranger who isn't allowed it", async () => {
    const profile = await factsAs(
      app({ about_visibility: { joined: "friends" } }),
      STRANGER,
    );
    expect(profile.createdAt).toBeUndefined();
    expect(profile.facts.joined).toBeUndefined();
  });

  it("saves a birthday of 13 or over, and refuses a younger one", async () => {
    const built = app({ birth_date: null });
    const patch = (birthDate: string | null) =>
      request(built)
        .patch("/api/v1/profiles/me")
        .set("Authorization", authHeader(USER_A))
        .send({ birthDate });

    const saved = await patch("2000-02-29");
    expect(saved.status).toBe(200);
    expect(saved.body.birthDate).toBe("2000-02-29");
    expect(saved.body.facts.age).toBeGreaterThan(20);

    const young = new Date();
    young.setUTCFullYear(young.getUTCFullYear() - 10);
    expect((await patch(young.toISOString().slice(0, 10))).status).toBe(422);

    expect((await patch(null)).body.birthDate).toBeNull();
  });
});

describe("gamer IDs and channels", () => {
  const withIds = (visibility = "everyone", friends = false) => ({
    ...baseSeed(),
    profiles: [
      buildProfile({
        profile_visibility: visibility,
        psn: "devuser_psn",
        switch_code: "SW-1234-5678-9012",
        tiktok: "https://www.tiktok.com/@devuser",
      }),
      buildProfile({ id: USER_B, username: "frienduser" }),
      buildProfile({ id: STRANGER, username: "stranger" }),
    ],
    friendships: friends ? [buildFriendship({ status: "accepted" })] : [],
  });
  const about = async (seed: ReturnType<typeof withIds>, viewer: string) => {
    const { app } = buildTestApp({ seed });
    return (
      await request(app)
        .get("/api/v1/profiles/devuser")
        .set("Authorization", authHeader(viewer))
    ).body.about;
  };

  it("keeps gamer IDs from a stranger, and shows them to a friend", async () => {
    expect(await about(withIds(), STRANGER)).toEqual({
      tiktok: "https://www.tiktok.com/@devuser",
    });
    expect(await about(withIds("everyone", true), USER_B)).toMatchObject({
      psn: "devuser_psn",
      switchCode: "SW-1234-5678-9012",
    });
  });

  it("starts a channel no wider than the profile, and an ID at only me on a private one", async () => {
    expect(await about(withIds("friends", false), STRANGER)).toEqual({});
    expect(await about(withIds("private", true), USER_B)).toEqual({});
  });

  it("stores each in one form, whatever was typed", async () => {
    const { app, state } = buildTestApp({ seed: baseSeed() });
    const response = await request(app)
      .patch("/api/v1/profiles/me")
      .set("Authorization", authHeader(USER_A))
      .send({
        switchCode: "1234 5678 9012",
        tiktok: "@kat.plays",
        youtube: "https://www.youtube.com/@PlayRates?si=x",
        twitch: "twitch.tv/ninja",
        riot: "Dev#EUW",
      });
    expect(response.status).toBe(200);
    expect(state.profiles[0]).toMatchObject({
      switch_code: "SW-1234-5678-9012",
      tiktok: "https://www.tiktok.com/@kat.plays",
      youtube: "https://www.youtube.com/@PlayRates",
      twitch: "https://www.twitch.tv/ninja",
      riot: "Dev#EUW",
    });
  });

  it("refuses a channel that would link somewhere else", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });
    for (const body of [
      { tiktok: "https://evil.example/@x" },
      { twitch: "javascript:alert(1)" },
      { switchCode: "SW-1234" },
      { psn: "1bad" },
    ]) {
      const response = await request(app)
        .patch("/api/v1/profiles/me")
        .set("Authorization", authHeader(USER_A))
        .send(body);
      expect(response.status).toBe(422);
    }
  });
});
