import { describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { Shop } from "@playrates/shared";
import { server } from "../../test/msw/server";
import { buildProfile } from "../../test/msw/handlers";
import { renderWithProviders } from "../../test/renderWithProviders";
import ShopPage from "./ShopPage";

const user = buildProfile();
const auth: { user: typeof user | null } = { user };
vi.mock("../../contexts/AuthContext", () => ({
    useAuth: () => ({ user: auth.user, isLoading: false }),
}));
vi.mock("../../contexts/AccountFormContext", () => ({
    useAccountForm: () => ({ openSignup: vi.fn(), openLogin: vi.fn() }),
}));

const API = "http://localhost:3000/api/v1";

const shop: Shop = {
    tokens: 200,
    items: [
        {
            item: "slot_pinned_review",
            kind: "slot",
            group: "slot",
            label: "Pinned reviews",
            price: 60,
            owned: 0,
            maxOwned: 3,
            affordable: true,
        },
    ],
};

describe("ShopPage", () => {
    // A link can name an item to open.
    it("opens the item a link names, and lets it go on close", async () => {
        server.use(http.get(`${API}/shop`, () => HttpResponse.json(shop)));
        renderWithProviders(<ShopPage />, {
            route: "/shop?item=slot_pinned_review",
        });
        const sheet = await screen.findByRole("dialog");
        expect(sheet).toHaveTextContent("Pinned reviews");
        await userEvent.click(screen.getByRole("button", { name: /close/i }));
        expect(screen.queryByRole("dialog")).toBeNull();
    });

    // Where a reaction's "use it" and its gift email send you.
    it("opens on the section a link's hash names", async () => {
        server.use(
            http.get(`${API}/shop`, () =>
                HttpResponse.json({
                    ...shop,
                    items: [
                        ...shop.items,
                        {
                            item: "frame_neon",
                            kind: "cosmetic",
                            group: "frame",
                            label: "Neon",
                            price: 150,
                            owned: 0,
                            maxOwned: 1,
                            affordable: true,
                        },
                        {
                            item: "react_hype",
                            kind: "reaction",
                            group: "reaction",
                            label: "Hype",
                            price: 75,
                            owned: 1,
                            maxOwned: 1,
                            affordable: true,
                        },
                    ],
                })
            )
        );
        renderWithProviders(<ShopPage />, { route: "/shop#reaction" });
        expect(
            await screen.findByRole("heading", { name: "Reactions" })
        ).toBeInTheDocument();
        expect(screen.queryByRole("heading", { name: "Frames" })).toBeNull();
    });

    const looks: Shop = {
        tokens: 200,
        items: [
            {
                item: "frame_neon",
                kind: "cosmetic",
                group: "frame",
                label: "Neon",
                price: 120,
                owned: 0,
                maxOwned: 1,
                affordable: true,
            },
            {
                item: "frame_aurora",
                kind: "cosmetic",
                group: "frame",
                label: "Aurora",
                price: 600,
                owned: 0,
                maxOwned: 1,
                affordable: false,
            },
            {
                item: "colour_mint",
                kind: "name",
                group: "colour",
                label: "Mint",
                price: 75,
                owned: 1,
                maxOwned: 1,
                affordable: true,
            },
        ],
    };
    const openLooks = async () => {
        server.use(http.get(`${API}/shop`, () => HttpResponse.json(looks)));
        renderWithProviders(<ShopPage />, { route: "/shop" });
        const frames = await screen.findByRole("region", { name: "Frames" });
        return {
            neon: within(frames).getByRole("button", { name: /Neon/ }),
            aurora: within(frames).getByRole("button", { name: /Aurora/ }),
            mint: screen.getByRole("button", { name: /Mint/ }),
        };
    };

    it("tries a look on before anything is bought, and takes it off", async () => {
        const { neon } = await openLooks();
        await userEvent.click(neon);
        expect(neon).toHaveAttribute("aria-pressed", "true");
        expect(screen.queryByRole("dialog")).toBeNull();
        expect(
            screen.getByRole("button", { name: /Buy Neon/ })
        ).toBeInTheDocument();

        await userEvent.click(neon);
        expect(neon).toHaveAttribute("aria-pressed", "false");
        expect(screen.queryByRole("button", { name: /Buy Neon/ })).toBeNull();
    });

    it("asks before it takes the tokens", async () => {
        const { neon } = await openLooks();
        await userEvent.click(neon);
        await userEvent.click(screen.getByRole("button", { name: /Buy Neon/ }));
        expect(await screen.findByRole("dialog")).toHaveTextContent("Neon");
    });

    it("says how far off a dear one is, with nothing to press", async () => {
        const { aurora } = await openLooks();
        await userEvent.click(aurora);
        expect(
            screen.getByRole("button", { name: /400.*more for Aurora/ })
        ).toBeDisabled();
        expect(screen.queryByRole("button", { name: /Gift/ })).toBeNull();
    });

    it("offers one that's yours to wear, or to give a friend", async () => {
        const { mint } = await openLooks();
        await userEvent.click(mint);
        expect(
            screen.getByRole("button", { name: "Use Mint" })
        ).toBeInTheDocument();
        await userEvent.click(
            screen.getByRole("button", { name: "Gift Mint" })
        );
        expect(
            await screen.findByRole("dialog", { name: /gift/i })
        ).toBeInTheDocument();
    });

    it("asks someone signed out to sign up, rather than sending them away", () => {
        auth.user = null;
        renderWithProviders(<ShopPage />, { route: "/shop" });
        expect(
            screen.getByRole("heading", { name: "Sign up to use the shop" })
        ).toBeInTheDocument();
        expect(
            screen.getByRole("button", { name: "Sign up" })
        ).toBeInTheDocument();
        auth.user = user;
    });

    it("says when it didn't load, and tries again", async () => {
        let broken = true;
        server.use(
            http.get(`${API}/shop`, () =>
                broken
                    ? new HttpResponse(null, { status: 500 })
                    : HttpResponse.json(shop)
            )
        );
        renderWithProviders(<ShopPage />, { route: "/shop" });
        const again = await screen.findByRole("button", { name: "Try again" });
        broken = false;
        await userEvent.click(again);
        expect(
            await screen.findByRole("heading", { name: "Shop" })
        ).toBeInTheDocument();
    });
});
