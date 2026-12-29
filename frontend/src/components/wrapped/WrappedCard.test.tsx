import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server } from "../../test/msw/server";
import { buildWrapped } from "../../test/wrapped";
import { renderWithProviders } from "../../test/renderWithProviders";
import WrappedCard from "./WrappedCard";

const API = "http://localhost:3000/api/v1";

let asked = 0;
const serve = (eligible = true) =>
    server.use(
        http.get(`${API}/users/:username/wrapped/:year`, ({ params }) => {
            asked += 1;
            return HttpResponse.json(
                buildWrapped({
                    username: String(params.username),
                    year: Number(params.year),
                    eligible,
                })
            );
        })
    );

const today = (iso: string) => vi.setSystemTime(new Date(iso));

beforeEach(() => {
    asked = 0;
    vi.useFakeTimers({ toFake: ["Date"] });
});
afterEach(() => vi.useRealTimers());

describe("WrappedCard", () => {
    it("offers the owner their year while it's open", async () => {
        today("2026-12-12T12:00:00Z");
        serve();
        renderWithProviders(<WrappedCard username="tester" isOwner band />);
        const card = await screen.findByRole("link", {
            name: /Your PlayRates Wrapped 2026/,
        });
        expect(card).toHaveAttribute("href", "/user/tester/wrapped/2026");
        expect(card).toHaveTextContent("Open my Wrapped");
    });

    it("only says Open on their profile, beside a title in two lines", async () => {
        today("2026-12-12T12:00:00Z");
        serve();
        renderWithProviders(<WrappedCard username="tester" isOwner />);
        const card = await screen.findByRole("link", { name: /Your/ });
        expect(card).not.toHaveTextContent("Open my Wrapped");
        expect(card).toHaveTextContent(/Open$/);
    });

    it("names whose year it is for a visitor, into January", async () => {
        today("2027-01-10T12:00:00Z");
        serve();
        renderWithProviders(<WrappedCard username="tester" isOwner={false} />);
        expect(
            await screen.findByRole("link", {
                name: "tester’s PlayRates Wrapped 2026",
            })
        ).toHaveAttribute("href", "/user/tester/wrapped/2026");
    });

    it("shows nothing, and asks for nothing, outside the window", async () => {
        today("2026-11-30T12:00:00Z");
        serve();
        const { container } = renderWithProviders(
            <WrappedCard username="tester" isOwner />
        );
        await new Promise((done) => setTimeout(done, 50));
        expect(container).toBeEmptyDOMElement();
        expect(asked).toBe(0);
    });

    it("shows nothing for a year too thin for a story", async () => {
        today("2026-12-20T12:00:00Z");
        serve(false);
        const { container } = renderWithProviders(
            <WrappedCard username="tester" isOwner />
        );
        await vi.waitFor(() => expect(asked).toBe(1));
        await new Promise((done) => setTimeout(done, 50));
        expect(container).toBeEmptyDOMElement();
    });

    it("asks nothing of a profile the viewer can't see", async () => {
        today("2026-12-20T12:00:00Z");
        serve();
        const { container } = renderWithProviders(
            <WrappedCard username="tester" isOwner={false} canSee={false} />
        );
        await new Promise((done) => setTimeout(done, 50));
        expect(container).toBeEmptyDOMElement();
        expect(asked).toBe(0);
    });
});
