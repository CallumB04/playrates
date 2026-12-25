import { describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import type { PatchNote } from "@playrates/shared";
import { authHeader, buildTestApp, USER_A } from "../helpers/buildTestApp.js";
import { baseSeed, buildProfile } from "../helpers/fixtures.js";
import { createPatchNoteDraftsRouter } from "../../src/modules/patchNoteDrafts/patchNoteDrafts.routes.js";

const ADMIN = "33333333-3333-3333-3333-333333333333";
const URL = "/api/v1/admin/patch-note-drafts";

const note: PatchNote = {
  title: "v1.3",
  intro: null,
  items: [{ kind: "feature", text: "Something new", link: null }],
  outro: null,
};

const build = () => {
  const base = baseSeed();
  const profiles = [
    ...base.profiles,
    buildProfile({ id: ADMIN, username: "admin", is_admin: true }),
  ];
  return buildTestApp({ seed: { ...base, profiles, ...PATCH_THREAD } });
};
const PATCH_THREAD = {
  communityThreads: [
    {
      id: 2,
      subject_kind: "patch_notes",
      game_id: null,
      profile_id: null,
      title: "PlayRates patch notes",
      author_id: null,
      created_at: "2026-10-01T00:00:00Z",
      last_activity_at: "2026-10-01T00:00:00Z",
    },
  ],
} as unknown as NonNullable<Parameters<typeof buildTestApp>[0]>["seed"];

type Method = "get" | "post" | "put" | "delete";
const send = (
  app: express.Express,
  method: Method,
  path = "",
  body?: object,
  as = ADMIN,
) => {
  const agent = request(app);
  return agent[method](`${URL}${path}`)
    .set("Authorization", authHeader(as))
    .send(body);
};

describe("patch notes drafts", () => {
  it("keeps, changes and throws away a draft, with nothing published", async () => {
    const { app, state } = build();
    const made = await send(app, "post", "", note);
    expect(made.status).toBe(201);
    const id = made.body.id as number;

    await send(app, "put", `/${id}`, { ...note, title: "v1.3.1" });
    expect((await send(app, "get")).body).toMatchObject([
      { id, note: { title: "v1.3.1" } },
    ]);
    const seen = await request(app).get("/api/v1/community/patch-notes");
    expect(seen.body.latest).toBeNull();

    expect((await send(app, "delete", `/${id}`)).status).toBe(204);
    expect(state.patchNoteDrafts).toEqual([]);
    expect(state.communityMessages).toEqual([]);
  });

  it("publishes it as last edited, once, telling nobody", async () => {
    const { app, state } = build();
    const { body } = await send(app, "post", "", note);
    const edited = { ...note, title: "v1.3 In my words" };

    const first = await send(app, "post", `/${body.id}/publish`, edited);
    expect(first.status).toBe(201);
    expect(first.body.patchNote).toEqual(edited);
    const second = await send(app, "post", `/${body.id}/publish`, edited);
    expect(second.status).toBe(404);

    expect(state.communityMessages).toHaveLength(1);
    expect(state.patchNoteDrafts).toEqual([]);
    expect(state.announcements).toEqual([]);
    expect(state.notifications).toEqual([]);
  });

  it("puts the draft back when publishing fails", async () => {
    const create = vi.fn();
    const app = express()
      .use(express.json())
      .use((req, _res, next) => {
        req.auth = { userId: ADMIN } as typeof req.auth;
        next();
      })
      .use(
        createPatchNoteDraftsRouter({
          repo: {
            list: vi.fn(),
            update: vi.fn(),
            create,
            remove: async () => true,
          },
          post: () => Promise.reject(new Error("down")),
        }),
      );
    expect((await request(app).post("/1/publish").send(note)).status).toBe(500);
    expect(create).toHaveBeenCalledWith(note);
  });

  it("answers 404 for a draft that isn't there", async () => {
    const { app } = build();
    expect((await send(app, "put", "/9", note)).status).toBe(404);
    expect((await send(app, "delete", "/9")).status).toBe(404);
  });

  it("refuses everyone but an admin, whatever they ask", async () => {
    const { app, state } = build();
    const { body } = await send(app, "post", "", note);
    const asks: [Method, string][] = [
      ["get", ""],
      ["post", ""],
      ["put", `/${body.id}`],
      ["delete", `/${body.id}`],
      ["post", `/${body.id}/publish`],
    ];
    for (const [method, path] of asks) {
      expect((await send(app, method, path, note, USER_A)).status).toBe(404);
    }
    expect((await request(app).get(URL)).status).toBe(401);
    expect(state.patchNoteDrafts).toHaveLength(1);
  });
});
