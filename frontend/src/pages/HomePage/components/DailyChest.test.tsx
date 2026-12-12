import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { DailyChest as Chest } from "@playrates/shared";
import { server } from "../../../test/msw/server";
import { buildProfile } from "../../../test/msw/handlers";
import { renderWithProviders } from "../../../test/renderWithProviders";
import DailyChest from "./DailyChest";

const API = "http://localhost:3000/api/v1";

const auth = vi.hoisted(() => ({ user: null as unknown }));
vi.mock("../../../contexts/AuthContext", () => ({ useAuth: () => auth }));

const closed: Chest = {
    day: "2026-12-12",
    opened: false,
    step: 3,
    range: { min: 3, max: 5 },
    tokens: null,
    next: { step: 3, range: { min: 3, max: 5 } },
};

let opens: number;

beforeEach(() => {
    auth.user = buildProfile();
    opens = 0;
    server.use(
        http.get(`${API}/me/chest`, () => HttpResponse.json(closed)),
        http.post(`${API}/me/chest/open`, () => {
            opens += 1;
            return HttpResponse.json({
                ...closed,
                opened: true,
                tokens: 4,
                next: { step: 4, range: { min: 4, max: 6 } },
                fresh: true,
            });
        })
    );
});

describe("DailyChest", () => {
    it("says what today's chest holds, and how long the run is, before it's opened", async () => {
        renderWithProviders(<DailyChest />);
        expect(
            await screen.findByText("Holds 3–5 tokens today.")
        ).toBeInTheDocument();
        expect(screen.getByText("3 days in a row")).toBeInTheDocument();
    });

    it("opens once, saying what it gave and what tomorrow's holds", async () => {
        renderWithProviders(<DailyChest />);
        const user = userEvent.setup({ delay: null });

        await user.click(await screen.findByRole("button", { name: "Open" }));

        expect(await screen.findByRole("status")).toHaveTextContent(
            "+4 tokens today. Tomorrow’s holds 4–6 tokens."
        );
        expect(screen.queryByRole("button", { name: "Open" })).toBeNull();
        expect(opens).toBe(1);
    });

    it("shows nothing to someone signed out", () => {
        auth.user = null;
        const { container } = renderWithProviders(<DailyChest />);
        expect(container).toBeEmptyDOMElement();
    });
});
