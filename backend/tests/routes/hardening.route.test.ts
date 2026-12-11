import { describe, expect, it } from "vitest";
import type { Express } from "express";
import request from "supertest";
import {
  authHeader,
  buildTestApp,
  USER_A,
  USER_B,
} from "../helpers/buildTestApp.js";
import { baseSeed } from "../helpers/fixtures.js";

describe("request ids", () => {
  it("keeps a caller's id that looks like one", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });

    const response = await request(app)
      .get("/health")
      .set("x-request-id", "abc-123_DEF");

    expect(response.headers["x-request-id"]).toBe("abc-123_DEF");
  });

  it("replaces one that is too long or has anything else in it", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });

    for (const given of ["x".repeat(65), "<script>", "a b"]) {
      const response = await request(app)
        .get("/health")
        .set("x-request-id", given);
      expect(response.headers["x-request-id"]).not.toBe(given);
      expect(response.headers["x-request-id"]).toMatch(/^[\w-]{36}$/);
    }
  });
});

describe("write ceiling", () => {
  const write = (app: Express, user?: string) => {
    const req = request(app).post("/api/v1/me/notifications/archive-all");
    return user ? req.set("Authorization", authHeader(user)) : req;
  };
  const heartbeat = (app: Express, user: string) =>
    request(app)
      .post("/api/v1/profiles/me/heartbeat")
      .set("Authorization", authHeader(user));

  it("refuses writes past sixty a minute, and leaves reads alone", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });

    for (let i = 0; i < 60; i++) {
      expect((await write(app, USER_A)).status).toBe(204);
    }

    expect((await write(app, USER_A)).status).toBe(429);
    const read = await request(app)
      .get("/api/v1/profiles/me")
      .set("Authorization", authHeader(USER_A));
    expect(read.status).toBe(200);
  });

  it("answers a refusal with the error envelope and when to try again", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });
    for (let i = 0; i < 60; i++) await write(app, USER_A);

    const refused = await write(app, USER_A);

    expect(refused.status).toBe(429);
    expect(refused.body.error.code).toBe("rate_limited");
    expect(Number(refused.headers["retry-after"])).toBeGreaterThan(0);
  });

  it("counts each account on its own, though they share an address", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });
    for (let i = 0; i < 60; i++) await write(app, USER_A);

    expect((await write(app, USER_A)).status).toBe(429);
    expect((await write(app, USER_B)).status).toBe(204);
  });

  it("counts a signed-out caller, or a bad token, by address", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });
    for (let i = 0; i < 60; i++) await write(app);

    expect((await write(app)).status).toBe(429);
    const badToken = await request(app)
      .post("/api/v1/me/notifications/archive-all")
      .set("Authorization", "Bearer forged");
    expect(badToken.status).toBe(429);
    expect((await write(app, USER_A)).status).toBe(204);
  });

  it("keeps bookkeeping in a bucket of its own, so it never spends a person's writes", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });

    for (let i = 0; i < 120; i++) {
      expect((await heartbeat(app, USER_A)).status).toBe(204);
    }
    expect((await write(app, USER_A)).status).toBe(204);
    expect((await heartbeat(app, USER_A)).status).toBe(429);
  });
});
