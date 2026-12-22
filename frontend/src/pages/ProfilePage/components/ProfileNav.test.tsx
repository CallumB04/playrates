import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { renderWithProviders } from "../../../test/renderWithProviders";
import ProfileNav from "./ProfileNav";

const open = (requestCount = 0) =>
    renderWithProviders(
        <Routes>
            <Route
                path="*"
                element={
                    <ProfileNav
                        username="ana"
                        active="lists"
                        counts={{ lists: 2, games: 12 }}
                        requestCount={requestCount}
                    />
                }
            />
        </Routes>,
        { route: "/user/ana/lists" }
    );

describe("ProfileNav", () => {
    it("lists every view as a link, marking the one you're on", () => {
        open();
        expect(screen.getAllByRole("link")).toHaveLength(7);
        expect(screen.getByRole("link", { name: /Games/ })).toHaveAttribute(
            "href",
            "/user/ana/games"
        );
        expect(screen.getByRole("link", { name: /Lists/ })).toHaveAttribute(
            "aria-current",
            "page"
        );
    });

    it("counts what's behind a view, but not the profile itself", () => {
        open();
        expect(screen.getByRole("link", { name: /Games/ })).toHaveTextContent(
            "Games12"
        );
        expect(screen.getByRole("link", { name: "Profile" })).toBeVisible();
    });

    it("flags friend requests waiting on Friends", () => {
        open(3);
        expect(screen.getByRole("link", { name: /Friends/ })).toHaveTextContent(
            "3 requests waiting"
        );
    });
});
