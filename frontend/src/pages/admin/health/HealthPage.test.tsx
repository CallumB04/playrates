import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type {
    AdminDatabaseSize,
    ClientErrorEntry,
    ServerErrorEntry,
} from "@playrates/shared";
import { server } from "../../../test/msw/server";
import { renderWithProviders } from "../../../test/renderWithProviders";
import HealthPage from "./HealthPage";

const API = "http://localhost:3000/api/v1";
const MB = 1024 * 1024;
const NOON = new Date();
NOON.setHours(12, 0, 0, 0);

const failed = (id: number, path: string): ServerErrorEntry => ({
    id,
    status: 500,
    code: "internal",
    method: "GET",
    path,
    message: "statement timeout",
    stack: null,
    requestId: null,
    userId: null,
    username: null,
    createdAt: NOON.toISOString(),
});
const crash = (id: number, path: string): ClientErrorEntry => ({
    id,
    message: "Failed to fetch",
    path,
    stack: null,
    build: null,
    userAgent: null,
    userId: "u1",
    username: "bee",
    createdAt: NOON.toISOString(),
});

const open = ({
    size = null,
    requests = [],
    crashes = [],
}: {
    size?: AdminDatabaseSize | null;
    requests?: ServerErrorEntry[];
    crashes?: ClientErrorEntry[];
}) => {
    server.use(
        http.get(`${API}/admin/health`, () =>
            HttpResponse.json({
                checkedAt: NOON.toISOString(),
                api: {
                    ok: true,
                    uptimeSeconds: 60,
                    commit: null,
                    region: null,
                    node: "v22",
                },
                database: { ok: true, latencyMs: 30, error: null, size },
                igdb: {
                    configured: true,
                    todayRequests: 4,
                    todayFailures: 0,
                    lastRequestAt: null,
                    lastFailureAt: null,
                    lastError: null,
                },
                errors: { last24h: 0, lastAt: null },
            })
        ),
        http.get(`${API}/admin/attention`, () =>
            HttpResponse.json({
                reports: 0,
                serverErrors: requests.length,
                clientErrors: crashes.length,
                patchNotes: 0,
            })
        ),
        http.get(`${API}/admin/errors`, () =>
            HttpResponse.json({ data: requests, nextBefore: null })
        ),
        http.get(`${API}/admin/client-errors`, () =>
            HttpResponse.json({ data: crashes, nextBefore: null })
        )
    );
    renderWithProviders(<HealthPage />);
};

const size = (overrides: Partial<AdminDatabaseSize>): AdminDatabaseSize => ({
    bytes: 372 * MB,
    limit: 500 * MB,
    days: [],
    perDay: 1.5 * MB,
    fullOn: "2027-04-14",
    ...overrides,
});

describe("HealthPage", () => {
    it.each([
        [{}, "Growing 1.5 MB a day, so full around 14 April 2027."],
        [{ fullOn: null }, "Growing 1.5 MB a day, so years from full."],
        [{ perDay: 0, fullOn: null }, "It isn’t growing."],
        [{ perDay: -MB, fullOn: null }, "It isn’t growing."],
        [
            { perDay: null, fullOn: null },
            "How fast it’s growing shows once there’s a week to go by.",
        ],
        [{ bytes: 510 * MB }, "It’s over its limit."],
    ])(
        "says how full the database is and where it's heading: %o",
        async (overrides, words) => {
            open({ size: size(overrides) });
            expect(await screen.findByText(words)).toBeInTheDocument();
            expect(
                screen.getByRole("img", { name: /of 500 MB used/ })
            ).toBeInTheDocument();
        }
    );

    it("makes one row of the same fault, whichever game it was", async () => {
        open({
            requests: [
                failed(3, "/games/12/reviews"),
                failed(2, "/games/40/reviews"),
                failed(1, "/games/12"),
            ],
            crashes: [crash(3, "/game/1"), crash(2, "/library"), crash(1, "/")],
        });
        const row = await screen.findByRole("button", {
            name: /GET \/games\/…\/reviews.*×2/,
        });
        expect(
            screen.getByRole("button", { name: /GET \/games\/12statement/ })
        ).toBeInTheDocument();
        expect(
            await screen.findByRole("button", {
                name: /3 pages.*Failed to fetch · 1 member.*×3/,
            })
        ).toBeInTheDocument();

        await userEvent.click(row);
        expect(
            screen.getByRole("button", { name: /GET \/games\/40\/reviews/ })
        ).toBeInTheDocument();
    });
});
