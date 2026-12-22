import { describe, expect, it } from "vitest";
import request from "supertest";
import {
  authHeader,
  buildTestApp,
  USER_A,
  USER_B,
} from "../helpers/buildTestApp.js";
import { baseSeed, buildProfile } from "../helpers/fixtures.js";

const ADMIN = "33333333-3333-3333-3333-333333333333";
const as = (user: string) => ({ Authorization: authHeader(user) });

const setup = () => {
  const seed = baseSeed();
  return buildTestApp({
    seed: {
      ...seed,
      profiles: [
        ...seed.profiles,
        buildProfile({ id: ADMIN, username: "admin", is_admin: true }),
      ],
    },
  });
};

const ask = (
  app: ReturnType<typeof setup>["app"],
  user: string,
  body: Record<string, unknown>,
) => request(app).post("/api/v1/game-requests").set(as(user)).send(body);

describe("asking for a game", () => {
  it("records the request, trimmed, for whoever asked", async () => {
    const { app, state } = setup();

    const response = await ask(app, USER_A, {
      title: "  Skies of Arcadia  ",
      note: "Dreamcast, 2000",
    });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      title: "Skies of Arcadia",
      note: "Dreamcast, 2000",
      status: "open",
    });
    expect(state.gameRequests).toHaveLength(1);
    expect(state.gameRequests[0]!.user_id).toBe(USER_A);
  });

  it("counts asking again for the same game as one request", async () => {
    const { app, state } = setup();

    const first = await ask(app, USER_A, { title: "Frostpunk 2" });
    const again = await ask(app, USER_A, { title: "frostpunk 2" });

    expect(again.body.id).toBe(first.body.id);
    expect(state.gameRequests).toHaveLength(1);
  });

  it("needs a sign-in", async () => {
    const { app } = setup();

    const response = await request(app)
      .post("/api/v1/game-requests")
      .send({ title: "Wordle" });

    expect(response.status).toBe(401);
  });

  it("refuses an empty title, a long note, and keys it doesn't know", async () => {
    const { app } = setup();

    expect((await ask(app, USER_A, { title: "   " })).status).toBe(422);
    expect(
      (await ask(app, USER_A, { title: "Wordle", note: "x".repeat(501) }))
        .status,
    ).toBe(422);
    expect(
      (await ask(app, USER_A, { title: "Wordle", userId: USER_B })).status,
    ).toBe(422);
  });

  it("goes in the export, and goes with the account", async () => {
    const { app, state } = setup();
    await ask(app, USER_A, { title: "A Blind Legend" });
    await ask(app, USER_B, { title: "Wordle" });

    const exported = await request(app)
      .get("/api/v1/profiles/me/export")
      .set(as(USER_A));
    expect(exported.body.gameRequests).toHaveLength(1);
    expect(exported.body.gameRequests[0].title).toBe("A Blind Legend");

    await request(app).delete("/api/v1/profiles/me").set(as(USER_A));
    expect(state.gameRequests.map((r) => r.title)).toEqual(["Wordle"]);
  });
});

describe("the requests queue", () => {
  it("lists open requests for an admin, with how many want each game", async () => {
    const { app } = setup();
    await ask(app, USER_A, { title: "Skies of Arcadia" });
    await ask(app, USER_B, { title: "skies of arcadia" });
    await ask(app, USER_B, { title: "Wordle" });

    const response = await request(app)
      .get("/api/v1/admin/game-requests")
      .set(as(ADMIN));

    expect(response.status).toBe(200);
    expect(response.body.meta.total).toBe(3);
    const arcadia = response.body.data.find(
      (r: { requester: string; title: string }) => r.requester === "devuser",
    );
    expect(arcadia.askedCount).toBe(2);
  });

  it("is a 404 to anyone who isn't an admin, and to the signed out", async () => {
    const { app } = setup();

    expect(
      (await request(app).get("/api/v1/admin/game-requests").set(as(USER_A)))
        .status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .patch("/api/v1/admin/game-requests/1")
          .set(as(USER_A))
          .send({ status: "added" })
      ).status,
    ).toBe(404);
    expect((await request(app).get("/api/v1/admin/game-requests")).status).toBe(
      401,
    );
  });

  it("closes a request as added, which takes it off the open list", async () => {
    const { app } = setup();
    const { body } = await ask(app, USER_A, { title: "Frostpunk 2" });

    const resolved = await request(app)
      .patch(`/api/v1/admin/game-requests/${body.id}`)
      .set(as(ADMIN))
      .send({ status: "added" });
    expect(resolved.status).toBe(200);
    expect(resolved.body.status).toBe("added");

    const open = await request(app)
      .get("/api/v1/admin/game-requests")
      .set(as(ADMIN));
    expect(open.body.data).toEqual([]);
    const added = await request(app)
      .get("/api/v1/admin/game-requests?status=added")
      .set(as(ADMIN));
    expect(added.body.data[0]).toMatchObject({ title: "Frostpunk 2" });
    expect(added.body.data[0].resolvedAt).not.toBeNull();
  });

  it("won't close one twice, or one that doesn't exist", async () => {
    const { app } = setup();
    const { body } = await ask(app, USER_A, { title: "Wordle" });
    const close = (id: number) =>
      request(app)
        .patch(`/api/v1/admin/game-requests/${id}`)
        .set(as(ADMIN))
        .send({ status: "dismissed" });

    expect((await close(body.id)).status).toBe(200);
    expect((await close(body.id)).status).toBe(404);
    expect((await close(999)).status).toBe(404);
  });

  it("refuses reopening a request through the queue", async () => {
    const { app } = setup();
    const { body } = await ask(app, USER_A, { title: "Wordle" });

    const response = await request(app)
      .patch(`/api/v1/admin/game-requests/${body.id}`)
      .set(as(ADMIN))
      .send({ status: "open" });

    expect(response.status).toBe(422);
  });
});
