import { expect, it } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
    Link,
    MemoryRouter,
    Route,
    Routes,
    useLocation,
    useNavigate,
} from "react-router-dom";
import { render } from "@testing-library/react";
import PageIn from "./PageIn";

const Pages = () => {
    const { pathname } = useLocation();
    const navigate = useNavigate();
    return (
        <PageIn key={pathname} pinned={pathname === "/game/1"}>
            <p>{pathname}</p>
            <Link to="/game/1">Open</Link>
            <button onClick={() => void navigate(-1)}>Back</button>
        </PageIn>
    );
};

it("plays a page's arrival, and nothing on one come back to", async () => {
    render(
        <MemoryRouter initialEntries={["/library"]}>
            <Routes>
                <Route path="*" element={<Pages />} />
            </Routes>
        </MemoryRouter>
    );
    const page = (path: string) => screen.getByText(path).parentElement;

    expect(page("/library")).toHaveClass("animate-page-rise");
    expect(page("/library")).not.toHaveAttribute("data-still");

    // Something is fixed to the screen here, so it can't move.
    await userEvent.click(screen.getByText("Open"));
    expect(page("/game/1")).toHaveClass("animate-page-in");

    await userEvent.click(screen.getByText("Back"));
    expect(page("/library")).toHaveAttribute("data-still");
    expect(page("/library")).not.toHaveClass("animate-page-rise");
});
