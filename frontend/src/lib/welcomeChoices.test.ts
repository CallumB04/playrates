import { beforeEach, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { server } from "../test/msw/server";
import { buildProfile } from "../test/msw/handlers";
import { resetRetries } from "./retryUntilSaved";
import { keepChoices, readChoices, sendChoices } from "./welcomeChoices";

const API = "http://localhost:3000/api/v1";
const ME = "me";
const background = { gameId: 1, url: "https://images.igdb.com/a.jpg" };
const profile = { profileVisibility: "everyone" as const };

beforeEach(() => {
    localStorage.clear();
    resetRetries();
});

describe("what's chosen at the end of the welcome", () => {
    it("is kept on the device, one choice beside the other", () => {
        keepChoices(ME, { background });
        keepChoices(ME, { profile });
        expect(readChoices(ME)).toEqual({ background, profile });
        expect(readChoices("someone else")).toEqual({});
    });

    it("is dropped once each has saved", async () => {
        server.use(
            http.patch(`${API}/profiles/me`, () =>
                HttpResponse.json(buildProfile())
            ),
            http.put(`${API}/me/onboarding/background`, () =>
                HttpResponse.json(buildProfile())
            )
        );
        keepChoices(ME, { background, profile });
        const saved = vi.fn();
        sendChoices(ME, saved);
        await vi.waitFor(() => expect(saved).toHaveBeenCalledTimes(2));
        expect(readChoices(ME)).toEqual({});
    });

    it("stays for another try when the connection drops", async () => {
        const asked = vi.fn();
        server.use(
            http.patch(`${API}/profiles/me`, () => {
                asked();
                return HttpResponse.error();
            })
        );
        keepChoices(ME, { profile });
        sendChoices(ME, vi.fn());
        await vi.waitFor(() => expect(asked).toHaveBeenCalled());
        expect(readChoices(ME)).toEqual({ profile });
    });

    it("is given up when it's refused for good", async () => {
        server.use(
            http.put(`${API}/me/onboarding/background`, () =>
                HttpResponse.json(
                    { error: { code: "insufficient_tokens", message: "No" } },
                    { status: 409 }
                )
            )
        );
        keepChoices(ME, { background });
        const saved = vi.fn();
        sendChoices(ME, saved);
        await vi.waitFor(() => expect(readChoices(ME)).toEqual({}));
        expect(saved).not.toHaveBeenCalled();
    });
});
