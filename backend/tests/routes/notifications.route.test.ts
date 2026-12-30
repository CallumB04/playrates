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
  buildNotification,
  buildProfile,
} from "../helpers/fixtures.js";

const friendRequest = (overrides = {}) =>
  buildNotification({
    id: 2,
    user_id: USER_B,
    kind: "friend_request",
    actor_id: USER_A,
    dedupe_key: `friend_request:${USER_A}`,
    ...overrides,
  });

describe("notifications", () => {
  it("lists the caller's unarchived notifications with an unread count", async () => {
    const { app } = buildTestApp({
      seed: { ...baseSeed(), notifications: [buildNotification()] },
    });

    const response = await request(app)
      .get("/api/v1/me/notifications")
      .set("Authorization", authHeader(USER_A));

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].kind).toBe("welcome");
    expect(response.body.unread).toBe(1);
  });

  it("does not hand one user another's notifications", async () => {
    const { app } = buildTestApp({
      seed: { ...baseSeed(), notifications: [buildNotification()] },
    });

    const response = await request(app)
      .get("/api/v1/me/notifications")
      .set("Authorization", authHeader(USER_B));

    expect(response.body.data).toEqual([]);
    expect(response.body.unread).toBe(0);
  });

  it("clears the badge when the bell is opened, and counts what comes after", async () => {
    const { app, state } = buildTestApp({
      seed: { ...baseSeed(), notifications: [buildNotification()] },
    });
    const feed = async () =>
      (
        await request(app)
          .get("/api/v1/me/notifications")
          .set("Authorization", authHeader(USER_A))
      ).body;

    expect(await feed()).toMatchObject({ unread: 1, unseen: 1, seenAt: null });

    const seen = await request(app)
      .post("/api/v1/me/notifications/seen")
      .set("Authorization", authHeader(USER_A));
    expect(seen.status).toBe(204);
    // Seen isn't read: the row stays unread until it's opened.
    expect(await feed()).toMatchObject({ unread: 1, unseen: 0 });

    state.notifications.push(
      buildNotification({
        id: 2,
        dedupe_key: "later",
        created_at: new Date(Date.now() + 1000).toISOString(),
      }),
    );
    expect(await feed()).toMatchObject({ unread: 2, unseen: 1 });
  });

  it("opens only the caller's own bell", async () => {
    const { app } = buildTestApp({
      seed: { ...baseSeed(), notifications: [buildNotification()] },
    });
    await request(app)
      .post("/api/v1/me/notifications/seen")
      .set("Authorization", authHeader(USER_B));

    const response = await request(app)
      .get("/api/v1/me/notifications")
      .set("Authorization", authHeader(USER_A));
    expect(response.body.unseen).toBe(1);

    expect(
      (await request(app).post("/api/v1/me/notifications/seen")).status,
    ).toBe(401);
  });

  /* Closing the bell reads what it showed, less what was marked unread
     while it was open, so it names them. */
  it("reads only the ones it's given, and only the caller's", async () => {
    const { app, state } = buildTestApp({
      seed: {
        ...baseSeed(),
        notifications: [
          buildNotification(),
          buildNotification({ id: 2, dedupe_key: "two" }),
          buildNotification({ id: 3, user_id: USER_B, dedupe_key: "theirs" }),
        ],
      },
    });

    const response = await request(app)
      .post("/api/v1/me/notifications/read-all")
      .set("Authorization", authHeader(USER_A))
      .send({ ids: [2, 3] });

    expect(response.status).toBe(204);
    const read = (id: number) =>
      state.notifications.find((n) => n.id === id)!.read_at !== null;
    expect([read(1), read(2), read(3)]).toEqual([false, true, false]);
  });

  it("still reads everything when it's sent nothing", async () => {
    const { app, state } = buildTestApp({
      seed: {
        ...baseSeed(),
        notifications: [
          buildNotification(),
          buildNotification({ id: 2, dedupe_key: "two" }),
        ],
      },
    });

    await request(app)
      .post("/api/v1/me/notifications/read-all")
      .set("Authorization", authHeader(USER_A));

    expect(state.notifications.every((n) => n.read_at !== null)).toBe(true);
  });

  it("refuses anything but a list of ids", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });
    const response = await request(app)
      .post("/api/v1/me/notifications/read-all")
      .set("Authorization", authHeader(USER_A))
      .send({ ids: ["1"], everyone: true });
    expect(response.status).toBe(422);
  });

  /* Two friends accepting on one day share a row in the bell, so the
     badge counts them once, by the day in the member's own time zone. */
  it("counts a row of several unread once on the badge", async () => {
    const accepted = (id: number, created_at: string) =>
      buildNotification({
        id,
        kind: "friend_accepted",
        actor_id: USER_B,
        dedupe_key: `friend_accepted:${id}`,
        created_at,
      });
    const { app } = buildTestApp({
      seed: {
        ...baseSeed(),
        notifications: [
          accepted(1, "2026-11-05T10:00:00.000Z"),
          accepted(2, "2026-11-05T09:00:00.000Z"),
          // The day before.
          accepted(3, "2026-11-04T09:00:00.000Z"),
          buildNotification({ id: 4, dedupe_key: "welcome-again" }),
          buildNotification({
            id: 5,
            dedupe_key: "read",
            read_at: "2026-11-05T11:00:00.000Z",
          }),
        ],
      },
    });

    const response = await request(app)
      .get("/api/v1/me/notifications")
      .set("Authorization", authHeader(USER_A));

    expect(response.body.unread).toBe(4);
    expect(response.body.unreadRows).toBe(3);
  });

  it("says what a day is by the member's own time zone", async () => {
    const seed = baseSeed();
    const accepted = (id: number, created_at: string) =>
      buildNotification({
        id,
        kind: "friend_accepted",
        actor_id: USER_B,
        dedupe_key: `friend_accepted:${id}`,
        created_at,
      });
    const { app } = buildTestApp({
      seed: {
        ...seed,
        profiles: seed.profiles!.map((p) =>
          p.id === USER_A ? { ...p, timezone: "Pacific/Auckland" } : p,
        ),
        // Two UTC days, one day in Auckland.
        notifications: [
          accepted(1, "2026-11-04T23:00:00.000Z"),
          accepted(2, "2026-11-05T01:00:00.000Z"),
        ],
      },
    });

    const response = await request(app)
      .get("/api/v1/me/notifications")
      .set("Authorization", authHeader(USER_A));

    expect(response.body.unreadRows).toBe(1);
  });

  it("counts every friend request waiting as one row, and a day's badges as one", async () => {
    const people = [1, 2, 3].map((n) => `5555555${n}-5555-5555-5555-555555555555`);
    const { app } = buildTestApp({
      seed: {
        ...baseSeed(),
        profiles: [
          ...baseSeed().profiles!,
          ...people.map((id, i) => buildProfile({ id, username: `asker${i}` })),
        ],
        friendships: people.map((id) =>
          buildFriendship({
            user_a_id: USER_A,
            user_b_id: id,
            requested_by: id,
            status: "pending",
          }),
        ),
        notifications: [
          ...people.map((actor_id, i) =>
            buildNotification({
              id: 10 + i,
              kind: "friend_request",
              actor_id,
              dedupe_key: `friend_request:${actor_id}`,
              created_at: `2026-11-0${i + 1}T09:00:00.000Z`,
            }),
          ),
          ...[1, 2].map((metal) =>
            buildNotification({
              id: 20 + metal,
              kind: "badge_earned",
              data: { badge: "finisher", metal },
              dedupe_key: `badge:finisher:${metal}`,
              created_at: "2026-11-05T09:00:00.000Z",
            }),
          ),
        ],
      },
    });
    const { body } = await request(app)
      .get("/api/v1/me/notifications")
      .set("Authorization", authHeader(USER_A));
    expect(body).toMatchObject({ unread: 5, unreadRows: 2, awaitingAnswer: 3 });
  });

  /* Clear all and its Undo, and a group of rows cleared as one. */
  it("changes many of the caller's at once, and none of anyone else's", async () => {
    const { app, state } = buildTestApp({
      seed: {
        ...baseSeed(),
        notifications: [
          buildNotification(),
          buildNotification({ id: 2, dedupe_key: "two" }),
          buildNotification({ id: 3, user_id: USER_B, dedupe_key: "theirs" }),
        ],
      },
    });
    const patch = (body: object) =>
      request(app)
        .patch("/api/v1/me/notifications")
        .set("Authorization", authHeader(USER_A))
        .send(body);
    const row = (id: number) => state.notifications.find((n) => n.id === id)!;

    expect((await patch({ ids: [1, 2, 3], archived: true })).status).toBe(204);
    expect(row(1).archived_at).not.toBeNull();
    // Clearing reads it, as it does one at a time.
    expect(row(2).read_at).not.toBeNull();
    expect(row(3).archived_at).toBeNull();

    await patch({ ids: [1, 2], archived: false, read: false });
    expect([row(1).archived_at, row(1).read_at]).toEqual([null, null]);

    expect((await patch({ ids: [], archived: true })).status).toBe(422);
    expect((await patch({ ids: [1] })).status).toBe(422);
    expect(
      (
        await request(app)
          .patch("/api/v1/me/notifications")
          .send({ ids: [1], read: true })
      ).status,
    ).toBe(401);
  });

  it("requires a signed-in caller", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });

    const response = await request(app).get("/api/v1/me/notifications");

    expect(response.status).toBe(401);
  });

  it("keeps archived notifications out of the default list", async () => {
    const { app } = buildTestApp({
      seed: {
        ...baseSeed(),
        notifications: [
          buildNotification({ archived_at: new Date().toISOString() }),
        ],
      },
    });

    const inbox = await request(app)
      .get("/api/v1/me/notifications")
      .set("Authorization", authHeader(USER_A));
    const archive = await request(app)
      .get("/api/v1/me/notifications?archived=true")
      .set("Authorization", authHeader(USER_A));

    expect(inbox.body.data).toEqual([]);
    expect(archive.body.data).toHaveLength(1);
  });

  /* An archived notification is still read, so the badge never counts rows
     the user can no longer see. */
  it("excludes archived rows from the unread count", async () => {
    const { app } = buildTestApp({
      seed: {
        ...baseSeed(),
        notifications: [
          buildNotification({ archived_at: new Date().toISOString() }),
        ],
      },
    });

    const response = await request(app)
      .get("/api/v1/me/notifications?archived=true")
      .set("Authorization", authHeader(USER_A));

    expect(response.body.unread).toBe(0);
  });

  it("marks one read, and back to unread again", async () => {
    const { app, state } = buildTestApp({
      seed: { ...baseSeed(), notifications: [buildNotification()] },
    });

    const read = await request(app)
      .patch("/api/v1/me/notifications/1")
      .set("Authorization", authHeader(USER_A))
      .send({ read: true });

    expect(read.status).toBe(200);
    expect(read.body.readAt).not.toBeNull();

    const unread = await request(app)
      .patch("/api/v1/me/notifications/1")
      .set("Authorization", authHeader(USER_A))
      .send({ read: false });

    expect(unread.body.readAt).toBeNull();
    expect(state.notifications[0]!.read_at).toBeNull();
  });

  it("reads a notification as it archives it", async () => {
    const { app, state } = buildTestApp({
      seed: { ...baseSeed(), notifications: [buildNotification()] },
    });

    const response = await request(app)
      .patch("/api/v1/me/notifications/1")
      .set("Authorization", authHeader(USER_A))
      .send({ archived: true });

    expect(response.body.archivedAt).not.toBeNull();
    expect(state.notifications[0]!.read_at).not.toBeNull();
  });

  it("rejects an empty patch", async () => {
    const { app } = buildTestApp({
      seed: { ...baseSeed(), notifications: [buildNotification()] },
    });

    const response = await request(app)
      .patch("/api/v1/me/notifications/1")
      .set("Authorization", authHeader(USER_A))
      .send({});

    expect(response.status).toBe(422);
  });

  it("will not let one user patch another's notification", async () => {
    const { app, state } = buildTestApp({
      seed: { ...baseSeed(), notifications: [buildNotification()] },
    });

    const response = await request(app)
      .patch("/api/v1/me/notifications/1")
      .set("Authorization", authHeader(USER_B))
      .send({ archived: true });

    expect(response.status).toBe(404);
    expect(state.notifications[0]!.archived_at).toBeNull();
  });

  it("marks everything read at once", async () => {
    const { app, state } = buildTestApp({
      seed: {
        ...baseSeed(),
        notifications: [
          buildNotification(),
          buildNotification({
            id: 3,
            kind: "friend_request",
            dedupe_key: null,
          }),
        ],
      },
    });

    const response = await request(app)
      .post("/api/v1/me/notifications/read-all")
      .set("Authorization", authHeader(USER_A));

    expect(response.status).toBe(204);
    expect(state.notifications.every((n) => n.read_at !== null)).toBe(true);
  });

  const READ = "2026-01-02T00:00:00.000Z";

  /* Offered once the inbox is all read, but a notification can land
     between the panel drawing and the press: that one stays. */
  it("archives everything read, and nothing unread", async () => {
    const { app, state } = buildTestApp({
      seed: {
        ...baseSeed(),
        notifications: [
          buildNotification({ read_at: READ }),
          buildNotification({ id: 3, dedupe_key: "a", read_at: READ }),
          buildNotification({ id: 4, dedupe_key: "b" }),
          buildNotification({
            id: 5,
            dedupe_key: "c",
            user_id: USER_B,
            read_at: READ,
          }),
        ],
      },
    });

    const response = await request(app)
      .post("/api/v1/me/notifications/archive-all")
      .set("Authorization", authHeader(USER_A));

    expect(response.status).toBe(204);
    const archived = (id: number) =>
      state.notifications.find((n) => n.id === id)!.archived_at !== null;
    expect([archived(1), archived(3)]).toEqual([true, true]);
    // Still unread, and someone else's.
    expect([archived(4), archived(5)]).toEqual([false, false]);
  });

  it("needs someone signed in to archive", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });
    const response = await request(app).post(
      "/api/v1/me/notifications/archive-all",
    );
    expect(response.status).toBe(401);
  });

  /* An unanswered request is a task, not news: it cannot be read or filed
     away, and no bulk action touches it, until it is accepted or declined. */
  describe("a friend request still waiting on an answer", () => {
    const waiting = (
      extra: Parameters<typeof buildNotification>[0][] = [],
    ) => ({
      ...baseSeed(),
      // USER_B asked USER_A, who has not answered.
      friendships: [buildFriendship({ requested_by: USER_B })],
      notifications: [
        buildNotification({
          id: 10,
          kind: "friend_request",
          actor_id: USER_B,
          dedupe_key: `friend_request:${USER_B}`,
        }),
        ...extra.map((n) => buildNotification(n)),
      ],
    });
    const request10 = (state: ReturnType<typeof buildTestApp>["state"]) =>
      state.notifications.find((n) => n.id === 10)!;

    it("is left out of a change to many at once", async () => {
      const { app, state } = buildTestApp({
        seed: waiting([{ id: 11, dedupe_key: "other" }]),
      });
      const response = await request(app)
        .patch("/api/v1/me/notifications")
        .set("Authorization", authHeader(USER_A))
        .send({ ids: [10, 11], archived: true });

      expect(response.status).toBe(204);
      expect(request10(state).archived_at).toBeNull();
      expect(
        state.notifications.find((n) => n.id === 11)!.archived_at,
      ).not.toBeNull();
    });

    it("cannot be read or archived by hand", async () => {
      const { app, state } = buildTestApp({ seed: waiting() });
      for (const body of [{ read: true }, { archived: true }]) {
        const response = await request(app)
          .patch("/api/v1/me/notifications/10")
          .set("Authorization", authHeader(USER_A))
          .send(body);
        expect(response.status).toBe(409);
        expect(response.body.error.code).toBe("request_unanswered");
      }
      expect(request10(state)).toMatchObject({
        read_at: null,
        archived_at: null,
      });
    });

    it("is left out of mark all read and archive all", async () => {
      const { app, state } = buildTestApp({
        seed: waiting([{ id: 11, dedupe_key: "w" }]),
      });
      const post = (path: string) =>
        request(app)
          .post(`/api/v1/me/notifications/${path}`)
          .set("Authorization", authHeader(USER_A));

      await post("read-all");
      await post("archive-all");

      expect(request10(state)).toMatchObject({
        read_at: null,
        archived_at: null,
      });
      // The welcome beside it was read and filed as usual.
      expect(
        state.notifications.find((n) => n.id === 11)!.archived_at,
      ).not.toBeNull();
    });

    it("is counted apart, so the panel knows what bulk actions can do", async () => {
      const { app } = buildTestApp({
        seed: waiting([{ id: 11, dedupe_key: "w" }]),
      });
      const response = await request(app)
        .get("/api/v1/me/notifications")
        .set("Authorization", authHeader(USER_A));
      expect(response.body).toMatchObject({ unread: 2, awaitingAnswer: 1 });
    });

    it("is ordinary again once answered", async () => {
      const { app } = buildTestApp({
        seed: {
          ...waiting(),
          friendships: [
            buildFriendship({ requested_by: USER_B, status: "accepted" }),
          ],
        },
      });
      const response = await request(app)
        .patch("/api/v1/me/notifications/10")
        .set("Authorization", authHeader(USER_A))
        .send({ archived: true });
      expect(response.status).toBe(200);
    });

    /* Otherwise it would sit unread, waiting on an answer nobody can give. */
    it("is read for the other party when its sender withdraws it", async () => {
      const { app, state } = buildTestApp({ seed: waiting() });
      const response = await request(app)
        .delete(`/api/v1/me/friends/${USER_A}`)
        .set("Authorization", authHeader(USER_B));
      expect(response.status).toBe(204);
      expect(request10(state).read_at).not.toBeNull();
    });
  });

  describe("friend requests", () => {
    it("raises one for the recipient when a request is sent", async () => {
      const { app, state } = buildTestApp({ seed: baseSeed() });

      await request(app)
        .post("/api/v1/me/friends/requests")
        .set("Authorization", authHeader(USER_A))
        .send({ userId: USER_B });

      expect(state.notifications).toHaveLength(1);
      expect(state.notifications[0]).toMatchObject({
        user_id: USER_B,
        kind: "friend_request",
        actor_id: USER_A,
      });
    });

    it("embeds the actor and the live relation", async () => {
      const { app } = buildTestApp({
        seed: {
          ...baseSeed(),
          friendships: [buildFriendship()],
          notifications: [friendRequest()],
        },
      });

      const response = await request(app)
        .get("/api/v1/me/notifications")
        .set("Authorization", authHeader(USER_B));

      expect(response.body.data[0]).toMatchObject({
        kind: "friend_request",
        relation: "request-received",
      });
      expect(response.body.data[0].actor.username).toBe("devuser");
    });

    /* The relation is read live rather than copied at send time — otherwise
       accepting on the profile page leaves the inbox offering Accept. */
    it("reports the relation as friend once the request is accepted", async () => {
      const { app } = buildTestApp({
        seed: {
          ...baseSeed(),
          friendships: [buildFriendship({ status: "accepted" })],
          notifications: [friendRequest()],
        },
      });

      const response = await request(app)
        .get("/api/v1/me/notifications")
        .set("Authorization", authHeader(USER_B));

      expect(response.body.data[0].relation).toBe("friend");
    });

    it("reports no relation once the request is gone", async () => {
      const { app } = buildTestApp({
        seed: { ...baseSeed(), notifications: [friendRequest()] },
      });

      const response = await request(app)
        .get("/api/v1/me/notifications")
        .set("Authorization", authHeader(USER_B));

      expect(response.body.data[0].relation).toBeNull();
    });

    it("reads the notification when the request is accepted", async () => {
      const { app, state } = buildTestApp({
        seed: {
          ...baseSeed(),
          friendships: [buildFriendship()],
          notifications: [friendRequest()],
        },
      });

      await request(app)
        .post(`/api/v1/me/friends/${USER_A}/accept`)
        .set("Authorization", authHeader(USER_B));

      expect(state.notifications[0]!.read_at).not.toBeNull();
    });

    /* USER_A sent it, USER_B accepts: the sender hears back. */
    it("tells the sender when their request is accepted", async () => {
      const { app, state } = buildTestApp({
        seed: {
          ...baseSeed(),
          friendships: [buildFriendship()],
          notifications: [friendRequest()],
        },
      });

      await request(app)
        .post(`/api/v1/me/friends/${USER_A}/accept`)
        .set("Authorization", authHeader(USER_B));

      const accepted = state.notifications.filter(
        (n) => n.kind === "friend_accepted",
      );
      expect(accepted).toHaveLength(1);
      expect(accepted[0]).toMatchObject({ user_id: USER_A, actor_id: USER_B });

      const inbox = await request(app)
        .get("/api/v1/me/notifications")
        .set("Authorization", authHeader(USER_A));
      expect(inbox.body.data[0]).toMatchObject({
        kind: "friend_accepted",
        actor: { username: "frienduser" },
      });
    });

    it("tells nobody when a request is declined", async () => {
      const { app, state } = buildTestApp({
        seed: {
          ...baseSeed(),
          friendships: [buildFriendship()],
          notifications: [friendRequest()],
        },
      });

      await request(app)
        .delete(`/api/v1/me/friends/${USER_A}`)
        .set("Authorization", authHeader(USER_B));

      expect(
        state.notifications.some((n) => n.kind === "friend_accepted"),
      ).toBe(false);
    });

    it("reads the notification when the request is declined", async () => {
      const { app, state } = buildTestApp({
        seed: {
          ...baseSeed(),
          friendships: [buildFriendship()],
          notifications: [friendRequest()],
        },
      });

      await request(app)
        .delete(`/api/v1/me/friends/${USER_A}`)
        .set("Authorization", authHeader(USER_B));

      expect(state.notifications[0]!.read_at).not.toBeNull();
    });

    /* Re-sending after a decline must resurface the row the recipient already
       has, not stack a second one under the same dedupe key. */
    it("resurfaces an archived request instead of adding another", async () => {
      const { app, state } = buildTestApp({
        seed: {
          ...baseSeed(),
          notifications: [
            friendRequest({
              read_at: new Date().toISOString(),
              archived_at: new Date().toISOString(),
            }),
          ],
        },
      });

      await request(app)
        .post("/api/v1/me/friends/requests")
        .set("Authorization", authHeader(USER_A))
        .send({ userId: USER_B });

      expect(state.notifications).toHaveLength(1);
      expect(state.notifications[0]!.read_at).toBeNull();
      expect(state.notifications[0]!.archived_at).toBeNull();
    });
  });
});
