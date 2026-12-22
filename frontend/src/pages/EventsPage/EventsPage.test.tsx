import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import type { EventSummary } from "@playrates/shared";
import { server } from "../../test/msw/server";
import { renderWithProviders } from "../../test/renderWithProviders";
import EventsPage from "./EventsPage";

const event = (
    id: number,
    timing: EventSummary["timing"],
    days: number
): EventSummary =>
    ({
        id,
        slug: `show-${id}`,
        name: `Show ${id}`,
        startsAt: new Date(Date.now() + days * 86_400_000).toISOString(),
        endsAt: null,
        timing,
        artworkUrl: null,
        artworks: [],
        watchUrl: timing === "live" ? "https://example.test" : null,
        logo: null,
        awards: null,
        games: [],
    }) as unknown as EventSummary;

const show = (events: EventSummary[]) => {
    server.use(
        http.get("http://localhost:3000/api/v1/events", () =>
            HttpResponse.json(events)
        )
    );
    renderWithProviders(<EventsPage />, { route: "/events" });
};
const names = (level: number) =>
    screen
        .getAllByRole("heading", { level })
        .map((h) => h.textContent)
        .filter((t) => t?.startsWith("Show"));

describe("EventsPage", () => {
    it("leads with what's on now, then what's soonest, then what's over", async () => {
        show([
            event(1, "past", -30),
            event(2, "upcoming", 60),
            event(3, "upcoming", 9),
            event(4, "live", 0),
        ]);
        expect(
            await screen.findByRole("region", { name: "Show 4" })
        ).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: /Watch live/ })
        ).toHaveAttribute("href", "https://example.test");
        expect(names(3)).toEqual(["Show 3", "Show 2", "Show 1"]);
        expect(screen.getByText("In 9 days")).toBeInTheDocument();
    });

    it("never leads with one that's over, and says there's nothing on", async () => {
        show([event(1, "past", -30)]);
        expect(await screen.findByText("Show 1")).toBeInTheDocument();
        expect(names(3)).toEqual(["Show 1"]);
        expect(
            screen.getByText(/When something’s happening/)
        ).toBeInTheDocument();
    });
});
