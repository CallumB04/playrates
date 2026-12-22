import { expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { ShopEntry } from "@playrates/shared";
import { server } from "../../test/msw/server";
import { buildProfile } from "../../test/msw/handlers";
import { renderWithProviders } from "../../test/renderWithProviders";
import ToastStack from "../feedback/ToastStack";
import ItemSheet from "./ItemSheet";

vi.mock("../../contexts/AuthContext", () => ({
    useAuth: () => ({ user: buildProfile() }),
}));

const API = "http://localhost:3000/api/v1";

const slot: ShopEntry = {
    item: "slot_pinned_review",
    kind: "slot",
    group: "slot",
    label: "Pinned reviews",
    price: 60,
    owned: 0,
    maxOwned: 3,
    affordable: true,
};

it("never shows a member the words of a broken request", async () => {
    server.use(
        http.get(`${API}/shop`, () =>
            HttpResponse.json({ tokens: 200, items: [slot] })
        ),
        http.post(`${API}/*`, () => new HttpResponse(null, { status: 502 }))
    );
    renderWithProviders(
        <>
            <ItemSheet item={slot} onClose={vi.fn()} />
            <ToastStack />
        </>
    );
    await userEvent.click(await screen.findByRole("button", { name: /^Buy/ }));
    expect(await screen.findByText("Couldn’t buy that")).toBeInTheDocument();
    expect(screen.queryByText(/status code/)).toBeNull();
});
