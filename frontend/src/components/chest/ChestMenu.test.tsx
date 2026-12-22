import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { DailyChest as Chest } from "@playrates/shared";
import { server } from "../../test/msw/server";
import { buildProfile } from "../../test/msw/handlers";
import { renderWithProviders } from "../../test/renderWithProviders";
import ChestMenu from "./ChestMenu";

const API = "http://localhost:3000/api/v1";

const auth = vi.hoisted(() => ({ user: null as unknown }));
vi.mock("../../contexts/AuthContext", () => ({ useAuth: () => auth }));

const closed: Chest = {
    day: "2026-12-12",
    opened: false,
    step: 3,
    range: { min: 3, max: 5 },
    tokens: null,
    next: { step: 3, range: { min: 3, max: 5 } },
};

const openedToday: Chest = {
    ...closed,
    opened: true,
    tokens: 4,
    next: { step: 4, range: { min: 4, max: 6 } },
    nextAt: new Date(Date.now() + 5 * 60 * 60_000).toISOString(),
};

let opens: number;
let fetches: number;

const serve = (chest: Chest) =>
    server.use(
        http.get(`${API}/me/chest`, () => {
            fetches += 1;
            return HttpResponse.json(chest);
        })
    );

beforeEach(() => {
    auth.user = buildProfile();
    opens = 0;
    fetches = 0;
    serve(closed);
    server.use(
        http.post(`${API}/me/chest/open`, () => {
            opens += 1;
            return HttpResponse.json({ ...openedToday, fresh: true });
        })
    );
});

/* The tests' matchMedia matches nothing, which is a phone. */
let restore: (() => void) | undefined;
const asDesktop = () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
        ...original(query),
        matches: true,
    })) as typeof window.matchMedia;
    restore = () => {
        window.matchMedia = original;
    };
};
afterEach(() => {
    restore?.();
    restore = undefined;
});

const ready = () =>
    screen.findByRole("button", { name: "Daily chest, ready to open" });

describe("ChestMenu", () => {
    it("marks a chest that's waiting to be opened, in words and with a dot", async () => {
        renderWithProviders(<ChestMenu />);
        const trigger = await ready();
        expect(trigger).toHaveAttribute("aria-expanded", "false");
        expect(screen.getByTestId("chest-dot")).toBeInTheDocument();
    });

    it("goes quiet once today's is opened, with no dot", async () => {
        serve(openedToday);
        renderWithProviders(<ChestMenu />);
        expect(
            await screen.findByRole("button", {
                name: "Daily chest, opened today. Next one tomorrow",
            })
        ).toBeInTheDocument();
        expect(screen.queryByTestId("chest-dot")).toBeNull();
    });

    it("opens a popover with what it holds and the run", async () => {
        asDesktop();
        renderWithProviders(<ChestMenu />);
        const user = userEvent.setup({ delay: null });

        await user.click(await ready());

        expect(
            await screen.findByRole("dialog", { name: "Daily chest" })
        ).toBeInTheDocument();
        expect(screen.getByRole("status")).toHaveTextContent(
            "3–5 tokens inside"
        );
        expect(screen.getByText("3 days in a row")).toBeInTheDocument();
        expect(await ready()).toHaveAttribute("aria-expanded", "true");
    });

    it("closes the popover on Escape", async () => {
        asDesktop();
        renderWithProviders(<ChestMenu />);
        const user = userEvent.setup({ delay: null });

        await user.click(await ready());
        await screen.findByRole("dialog", { name: "Daily chest" });
        await user.keyboard("{Escape}");

        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    });

    it("opens once from the phone's sheet, saying what it gave and no more", async () => {
        renderWithProviders(<ChestMenu />);
        const user = userEvent.setup({ delay: null });

        await user.click(await ready());
        await user.click(
            await screen.findByRole("button", { name: "Open chest" })
        );

        const status = await screen.findByRole("status");
        expect(status).toHaveTextContent("+4 tokens added");
        expect(status).not.toHaveTextContent(/today/);
        expect(status).not.toHaveTextContent(/Tomorrow/);
        // Still there, shut, saying when the next one comes.
        expect(
            screen.getByRole("button", { name: /Next chest in \d+h \d+m/ })
        ).toBeDisabled();
        expect(screen.queryByTestId("chest-dot")).toBeNull();
        expect(opens).toBe(1);
    });

    it("shows nothing to someone signed out, and asks for nothing", () => {
        auth.user = null;
        const { container } = renderWithProviders(<ChestMenu />);
        expect(container).toBeEmptyDOMElement();
        expect(fetches).toBe(0);
    });
});
