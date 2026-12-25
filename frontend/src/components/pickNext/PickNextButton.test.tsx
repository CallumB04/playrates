import { expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "../../test/msw/server";
import { renderWithProviders } from "../../test/renderWithProviders";
import PickNextButton from "./PickNextButton";

vi.mock("./PickNextPopup", () => ({ default: () => <p>The picker</p> }));

it("opens the picker and notes only that it was used, even when noting fails", async () => {
    const uses: unknown[] = [];
    server.use(
        http.post(
            "http://localhost:3000/api/v1/me/uses",
            async ({ request }) => {
                uses.push(await request.json());
                return HttpResponse.json({}, { status: 500 });
            }
        )
    );
    renderWithProviders(
        <PickNextButton>
            {(open) => <button onClick={open}>Pick for me</button>}
        </PickNextButton>
    );
    await userEvent.click(screen.getByRole("button", { name: "Pick for me" }));

    expect(await screen.findByText("The picker")).toBeInTheDocument();
    await waitFor(() => expect(uses).toEqual([{ feature: "pick" }]));
});
