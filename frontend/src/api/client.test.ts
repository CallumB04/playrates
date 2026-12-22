import { afterEach, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { server } from "../test/msw/server";
import { ApiError, api } from "./client";
import { fetchGames, fetchProfileByUsername } from "./index";
import { goOffline } from "../test/offline";

const API = "http://localhost:3000/api/v1";

describe("api client", () => {
    it("prefixes requests with the versioned API base", async () => {
        const page = await fetchGames();
        expect(page.data).toHaveLength(2);
    });

    /** Set once by the interceptor, so no endpoint passes it explicitly. */
    it("attaches the Supabase access token", async () => {
        let seen: string | null = null;
        server.use(
            http.get(`${API}/games`, ({ request }) => {
                seen = request.headers.get("Authorization");
                return HttpResponse.json({
                    data: [],
                    meta: { page: 1, limit: 25, total: 0 },
                });
            })
        );

        await fetchGames();
        expect(seen).toBe("Bearer test-access-token");
    });

    it("sends no token for a read that is the same for everyone", async () => {
        let seen: string | null = "unset";
        server.use(
            http.get(`${API}/genres`, ({ request }) => {
                seen = request.headers.get("Authorization");
                return HttpResponse.json({ data: [] });
            })
        );

        await api.get("/genres", { anonymous: true });
        expect(seen).toBeNull();
    });

    it("passes filters through as query parameters", async () => {
        let url = "";
        server.use(
            http.get(`${API}/games`, ({ request }) => {
                url = request.url;
                return HttpResponse.json({
                    data: [],
                    meta: { page: 1, limit: 25, total: 0 },
                });
            })
        );

        await fetchGames({ search: "portal", excludeLogged: true });
        expect(url).toContain("search=portal");
        expect(url).toContain("excludeLogged=true");
    });

    describe("error mapping", () => {
        /** A caller must be able to tell these apart to react correctly. */
        it("preserves the status and code from the API", async () => {
            server.use(
                http.get(`${API}/profiles/:username`, () =>
                    HttpResponse.json(
                        {
                            error: {
                                code: "not_found",
                                message: "Profile not found",
                            },
                        },
                        { status: 404 }
                    )
                )
            );

            const error = await fetchProfileByUsername("ghost").catch((e) => e);

            expect(error).toBeInstanceOf(ApiError);
            expect(error.status).toBe(404);
            expect(error.code).toBe("not_found");
            expect(error.message).toBe("Profile not found");
            expect(error.isNotFound).toBe(true);
            expect(error.isServerError).toBe(false);
        });

        it("flags auth failures distinctly from not-found", async () => {
            server.use(
                http.get(`${API}/profiles/me`, () =>
                    HttpResponse.json(
                        { error: { code: "unauthorized", message: "nope" } },
                        { status: 401 }
                    )
                )
            );

            const error = await api.get("/profiles/me").catch((e) => e);
            expect(error.isUnauthorized).toBe(true);
            expect(error.isNotFound).toBe(false);
        });

        it("exposes validation details so a form can highlight a field", async () => {
            server.use(
                http.put(`${API}/me/game-logs/1`, () =>
                    HttpResponse.json(
                        {
                            error: {
                                code: "validation_failed",
                                message: "Request validation failed",
                                details: {
                                    rating: [
                                        "Rating must be a multiple of 0.5",
                                    ],
                                },
                            },
                        },
                        { status: 422 }
                    )
                )
            );

            const error = await api
                .put("/me/game-logs/1", { status: "played" })
                .catch((e) => e);

            expect(error.isValidation).toBe(true);
            expect(error.details).toEqual({
                rating: ["Rating must be a multiple of 0.5"],
            });
        });

        it("marks 5xx as a server error", async () => {
            server.use(
                http.get(`${API}/games`, () =>
                    HttpResponse.json(
                        { error: { code: "internal_error", message: "boom" } },
                        { status: 500 }
                    )
                )
            );

            const error = await fetchGames().catch((e) => e);
            expect(error.isServerError).toBe(true);
        });

        it("still produces an ApiError when the body is not our envelope", async () => {
            server.use(
                http.get(`${API}/games`, () =>
                    HttpResponse.text("gateway timeout", { status: 504 })
                )
            );

            const error = await fetchGames().catch((e) => e);
            expect(error).toBeInstanceOf(ApiError);
            expect(error.status).toBe(504);
        });
    });

    describe("requests", () => {
        it("sends an object as JSON and a picture as its own bytes", async () => {
            const seen: { type: string | null; body: string }[] = [];
            server.use(
                http.post(`${API}/echo`, async ({ request }) => {
                    seen.push({
                        type: request.headers.get("Content-Type"),
                        body: await request.text(),
                    });
                    return new HttpResponse(null, { status: 204 });
                })
            );

            const json = await api.post("/echo", { a: 1 });
            await api.post("/echo", new Blob(["png"], { type: "image/png" }), {
                headers: { "Content-Type": "image/png" },
            });

            expect(json.data).toBeUndefined();
            expect(seen).toEqual([
                { type: "application/json", body: '{"a":1}' },
                { type: "image/png", body: "png" },
            ]);
        });

        it("leaves empty query parameters out", async () => {
            let url = "";
            server.use(
                http.get(`${API}/echo`, ({ request }) => {
                    url = request.url;
                    return HttpResponse.json({});
                })
            );

            await api.get("/echo", { params: { a: 1, b: undefined, c: null } });

            expect(url).toBe(`${API}/echo?a=1`);
        });

        it("turns a request that never arrives into an ApiError", async () => {
            server.use(http.get(`${API}/echo`, () => HttpResponse.error()));

            const error = await api.get("/echo").catch((e) => e);

            expect(error).toBeInstanceOf(ApiError);
            expect(error.status).toBeUndefined();
        });
    });
});

describe("urlFor", () => {
    /* The live site's API is on its own origin, so its base is "": a URL
       built without the page to resolve against threw, and every request
       failed. */
    it("resolves a same-origin base against the page", async () => {
        vi.resetModules();
        vi.doMock("../lib/env", () => ({
            env: { apiBaseUrl: "", supabaseUrl: "", supabaseAnonKey: "" },
        }));
        const { urlFor: relative } = await import("./client");

        expect(relative("/games", { limit: 2 })).toBe(
            `${window.location.origin}/api/v1/games?limit=2`
        );
        vi.doUnmock("../lib/env");
    });

    it("sends several values for one filter as a comma list, and none as nothing", async () => {
        const { urlFor: build } = await import("./client");
        const url = new URL(
            build("/games", { system: ["ds", "3ds"], genre: [] })
        );
        expect(url.searchParams.get("system")).toBe("ds,3ds");
        expect(url.searchParams.has("genre")).toBe(false);
    });

    describe("offline", () => {
        afterEach(() => vi.restoreAllMocks());

        /* Refused before it leaves, rather than queued to land later
           behind the member's back, or failing as a vague network error. */
        it("refuses a change without sending it, and says why", async () => {
            const sent = vi.fn();
            server.use(
                http.post(`${API}/me/logs`, () => {
                    sent();
                    return HttpResponse.json({});
                })
            );
            goOffline();

            const error = await api
                .post("/me/logs", { gameId: 1 })
                .catch((e: unknown) => e);

            expect(error).toBeInstanceOf(ApiError);
            expect(error).toMatchObject({ code: "offline" });
            expect((error as ApiError).message).toMatch(/You’re offline/);
            expect(sent).not.toHaveBeenCalled();
        });

        it("still asks for reads, which the browser may yet answer", async () => {
            goOffline();
            const page = await fetchGames();
            expect(page.data).toHaveLength(2);
        });
    });
});
