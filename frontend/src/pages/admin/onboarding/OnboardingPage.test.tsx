import { describe, expect, it } from "vitest";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { AdminOnboarding, AdminOnboardingResult } from "@playrates/shared";
import { server } from "../../../test/msw/server";
import { renderWithProviders } from "../../../test/renderWithProviders";
import OnboardingPage from "./OnboardingPage";

const API = "http://localhost:3000/api/v1/admin";

const result = (
    answer: AdminOnboardingResult["answer"],
    joined: number,
    over: Partial<AdminOnboardingResult> = {}
): AdminOnboardingResult => ({
    answer,
    joined,
    finished: 0,
    dayOne: { of: joined, games: 0, three: 0 },
    backWeek: { back: 0, of: 0 },
    backMonth: { back: 0, of: 0 },
    ...over,
});

const onboarding = (over: Partial<AdminOnboarding> = {}): AdminOnboarding => ({
    range: "30d",
    since: "2026-12-29T00:00:00Z",
    changed: 2,
    typicalSeconds: 230,
    results: [
        result("everyone", 10, { finished: 6 }),
        result("new", 6, {
            finished: 5,
            dayOne: { of: 4, games: 18, three: 3 },
            backWeek: { back: 1, of: 4 },
        }),
        result("none", 4),
    ],
    journeys: {
        everyone: [
            { step: "joined", passed: 10, skipped: 0, nothingToAsk: 0 },
            { step: "question", passed: 6, skipped: 0, nothingToAsk: 0 },
            { step: "finish", passed: 6, skipped: 0, nothingToAsk: 0 },
        ],
        new: [
            { step: "question", passed: 6, skipped: 0, nothingToAsk: 0 },
            { step: "genres", passed: 6, skipped: 0, nothingToAsk: 0 },
            { step: "wishlist", passed: 5, skipped: 2, nothingToAsk: 1 },
        ],
    },
    genres: [{ genre: "rpg", people: 5 }],
    imports: [{ kind: "steam", started: 5, finished: 3 }],
    devices: [{ device: "phone", joined: 8, finished: 4 }],
    ...over,
});

const render = (data: AdminOnboarding) => {
    server.use(http.get(`${API}/onboarding`, () => HttpResponse.json(data)));
    renderWithProviders(<OnboardingPage />);
};

const section = async (name: string) =>
    within((await screen.findByRole("heading", { name })).closest("section")!);

describe("OnboardingPage", () => {
    it("counts every answer beside its share, with no answer apart", async () => {
        render(onboarding());
        const choices = await section("What they choose");
        expect(
            choices.getByText("10 joined · 2 changed their answer")
        ).toBeInTheDocument();
        const none = within(
            choices.getByText("Hasn’t answered").closest("div")!
        );
        expect(none.getByText("40%")).toBeInTheDocument();
        expect(none.getByText("people").parentElement).toHaveTextContent(
            "4 people"
        );
        expect(choices.queryByText("RPG")).toBeNull();
        await userEvent.click(
            choices.getByRole("button", { name: "Genres picked" })
        );
        expect(choices.getByText("RPG")).toBeInTheDocument();
    });

    it("takes everyone's journey, then one route's own", async () => {
        render(onboarding());
        const journey = await section("The journey");
        const plot = () => journey.getByRole("slider");
        plot().focus();
        await userEvent.keyboard("{ArrowLeft}");
        expect(plot()).toHaveAttribute(
            "aria-valuetext",
            "Question, 60%: 6 completed, 4 stopped here"
        );
        await userEvent.click(
            journey.getByRole("radio", { name: "Find something new" })
        );
        expect(plot()).toHaveAttribute(
            "aria-valuetext",
            "Wishlist, 83%: 2 completed, 2 skipped, 1 with nothing to do, 1 stopped here"
        );
        await userEvent.click(
            journey.getByRole("radio", { name: "Sort out my backlog" })
        );
        expect(
            journey.getByText("No one has chosen this yet.")
        ).toBeInTheDocument();
    });

    it("says how each answer got on, and when it's too soon to", async () => {
        render(onboarding());
        const row = within(
            (await section("Did it work"))
                .getByText("Find something new")
                .closest("li")!
        );
        expect(row.getByText("83%")).toBeInTheDocument();
        expect(row.getByText("4.5")).toBeInTheDocument();
        expect(row.getByText("3 of 4 added 3+")).toBeInTheDocument();
        expect(row.getByText("1 of 4")).toBeInTheDocument();
        expect(row.getByText("Too soon")).toBeInTheDocument();
    });

    it("counts who started an import and never finished as giving up", async () => {
        render(onboarding());
        await userEvent.click(
            await screen.findByRole("button", { name: "Imports and devices" })
        );
        expect(
            screen.getByRole("row", { name: "Steam 5 3 2" })
        ).toBeInTheDocument();
        expect(
            screen.getByText("4 min to finish, usually")
        ).toBeInTheDocument();
    });

    it("has Just looking around only where someone in the period said it", async () => {
        const base = onboarding();
        render(base);
        await section("What they choose");
        expect(screen.queryByText("Just looking around")).toBeNull();
        cleanup();
        render({ ...base, results: [...base.results, result("around", 1)] });
        await section("What they choose");
        // The choices, the journey's routes and the results.
        expect(
            screen.getAllByText("Just looking around").length
        ).toBeGreaterThanOrEqual(3);
    });

    it("says it starts with the next person, before anyone has had it", async () => {
        render(onboarding({ since: null, results: [result("everyone", 0)] }));
        expect(await screen.findByText(/Nothing yet/)).toBeInTheDocument();
        expect(screen.queryByText("The journey")).toBeNull();
    });
});
