import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { server } from "../test/msw/server";
import { renderWithProviders } from "../test/renderWithProviders";
import { LogFlowProvider } from "../components/gamelog/LogFlow";
import EventPage from "./EventPage/EventPage";
import EventsPage from "./EventsPage/EventsPage";
import Gaming25Page from "./Gaming25Page/Gaming25Page";
import GamePage from "./GamePage/GamePage";
import ListPage from "./ListPage/ListPage";

vi.mock("../contexts/AuthContext", () => ({
    useAuth: () => ({ user: null, isLoading: false }),
}));
vi.mock("../contexts/AccountFormContext", () => ({
    useAccountForm: () => ({ openSignup: vi.fn(), openLogin: vi.fn() }),
}));

const API = "http://localhost:3000/api/v1";

const open = (
    path: string,
    route: string,
    element: ReactElement,
    status: number
) => {
    // Every read fails the same way: only the page's own matters here.
    server.use(http.get(`${API}/*`, () => new HttpResponse(null, { status })));
    renderWithProviders(
        <LogFlowProvider>
            <Routes>
                <Route path={path} element={element} />
            </Routes>
        </LogFlowProvider>,
        { route }
    );
};

const PAGES: [string, string, string, () => ReactElement][] = [
    ["These events didn’t load", "/events", "/events", () => <EventsPage />],
    [
        "This event didn’t load",
        "/events/:slug",
        "/events/x",
        () => <EventPage />,
    ],
    ["This game didn’t load", "/games/:gameID", "/games/1", () => <GamePage />],
    [
        "This list didn’t load",
        "/user/:username/lists/:listId",
        "/user/kai/lists/9",
        () => <ListPage />,
    ],
    [
        "This Gaming 25 didn’t load",
        "/user/:username/gaming-25",
        "/user/kai/gaming-25",
        () => <Gaming25Page />,
    ],
];

describe("a page whose data doesn't load", () => {
    it.each(PAGES)(
        "says “%s”, and can try again",
        async (title, path, route, page) => {
            open(path, route, page(), 500);
            expect(await screen.findByText(title)).toBeInTheDocument();
            expect(
                screen.getByRole("button", { name: "Try again" })
            ).toBeInTheDocument();
        }
    );

    it("is still a missing game when the API says there isn't one", async () => {
        open("/games/:gameID", "/games/1", <GamePage />, 404);
        expect(await screen.findByText("Game not found")).toBeInTheDocument();
    });

    it("is still a hidden list when the API says there isn't one", async () => {
        const [, path, route, page] = PAGES[3]!;
        open(path, route, page(), 404);
        expect(
            await screen.findByText("This list can’t be shown")
        ).toBeInTheDocument();
    });
});
