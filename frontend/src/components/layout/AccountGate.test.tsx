import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { useAuth } from "../../contexts/AuthContext";
import { AuthProvider } from "../../contexts/AuthProvider";
import { AccountFormProvider } from "../../contexts/AccountFormProvider";
import { supabase } from "../../lib/supabase";
import { buildProfile } from "../../test/msw/handlers";
import { server } from "../../test/msw/server";
import { renderWithProviders } from "../../test/renderWithProviders";
import AccountGate from "./AccountGate";
import Header from "./Header";
import TabBar from "./TabBar";

const API = "http://localhost:3000/api/v1";
const session = { access_token: "t", user: { id: "u-1" } };
let status = 500;

const Page = () => {
    const { user, isLoading } = useAuth();
    return (
        <p>
            {user ? `Hello ${user.username}` : isLoading ? "…" : "Signed out"}
        </p>
    );
};

const open = (route = "/") =>
    renderWithProviders(
        <AuthProvider>
            <AccountFormProvider>
                <Header />
                <AccountGate bare={false}>
                    <Page />
                </AccountGate>
                <TabBar />
            </AccountFormProvider>
        </AuthProvider>,
        { route }
    );

const changeSession = (event: string, next: unknown) => {
    const change = vi.mocked(supabase.auth.onAuthStateChange).mock
        .lastCall![0] as (event: string, next: unknown) => void;
    act(() => change(event, next));
};

const loginButtons = () =>
    screen.queryAllByRole("button", { name: /Log in|Join PlayRates/ });

beforeEach(() => {
    status = 500;
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: { session },
    } as never);
    server.use(
        http.post(
            `${API}/profiles/me/heartbeat`,
            () => new HttpResponse(null, { status: 204 })
        ),
        http.get(`${API}/profiles/me`, () =>
            status === 200
                ? HttpResponse.json(buildProfile({ username: "devuser" }))
                : new HttpResponse(null, { status })
        )
    );
});
afterEach(() => {
    vi.mocked(supabase.auth.refreshSession).mockReset();
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
        data: { session: { access_token: "test-access-token" } },
    } as never);
});

describe("a signed-in member whose own profile doesn't load", () => {
    it("gets one retry in place of the page, and is never asked to log in", async () => {
        open();
        expect(
            await screen.findByText("Your profile didn’t load")
        ).toBeInTheDocument();
        expect(screen.queryByText("Signed out")).toBeNull();
        expect(loginButtons()).toHaveLength(0);
        expect(
            screen.getAllByRole("button", { name: "Try again" })
        ).toHaveLength(1);

        status = 200;
        await userEvent.click(
            screen.getByRole("button", { name: "Try again" })
        );
        expect(await screen.findByText("Hello devuser")).toBeInTheDocument();
        expect(screen.queryByText("Your profile didn’t load")).toBeNull();
    });

    it("keeps the retry up when it fails again", async () => {
        open();
        const retry = await screen.findByRole("button", { name: "Try again" });
        await userEvent.click(retry);
        await waitFor(() => expect(retry).toBeEnabled());
        expect(retry).toBeInTheDocument();
        expect(loginButtons()).toHaveLength(0);
    });

    it("can still log out from More", async () => {
        open();
        await screen.findByText("Your profile didn’t load");
        await userEvent.click(screen.getByRole("button", { name: "More" }));
        const sheet = within(await screen.findByRole("dialog"));
        expect(sheet.queryByRole("button", { name: "Log in" })).toBeNull();
        await userEvent.click(sheet.getByRole("button", { name: "Log out" }));
        expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    });

    it("is signed out once the session really ends", async () => {
        open();
        await screen.findByText("Your profile didn’t load");
        changeSession("SIGNED_OUT", null);
        expect(await screen.findByText("Signed out")).toBeInTheDocument();
        expect(loginButtons().length).toBeGreaterThan(0);
    });

    it.each([401, 404])(
        "has Supabase check the session when the API answers %i",
        async (refusal) => {
            status = refusal;
            vi.mocked(supabase.auth.refreshSession).mockImplementation(
                async () => {
                    // As it is for real: an answer from Supabase, not at once.
                    await Promise.resolve();
                    changeSession("SIGNED_OUT", null);
                    return { data: { session: null, user: null } } as never;
                }
            );
            open();
            expect(await screen.findByText("Signed out")).toBeInTheDocument();
        }
    );

    it("doesn't question the session over a server error", async () => {
        open();
        await screen.findByText("Your profile didn’t load");
        expect(supabase.auth.refreshSession).not.toHaveBeenCalled();
    });

    it("still gets a page that doesn't read the account", async () => {
        open("/privacy");
        expect(await screen.findByText("…")).toBeInTheDocument();
        await waitFor(() => expect(loginButtons()).toHaveLength(0));
        expect(screen.queryByText("Your profile didn’t load")).toBeNull();
    });
});
