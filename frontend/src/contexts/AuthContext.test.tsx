import { afterEach, describe, expect, it, vi } from "vitest";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../test/renderWithProviders";
import { supabase } from "../lib/supabase";
import { useAuth } from "./AuthContext";
import { useNotificationState } from "./NotificationContext";
import { AuthProvider } from "./AuthProvider";
import { goOffline } from "../test/offline";

const Toasts = () => (
    <>
        {useNotificationState().toasts.map((toast) => (
            <p key={toast.id}>{toast.text}</p>
        ))}
    </>
);

const SignOut = () => {
    const { signOut } = useAuth();
    return (
        <button type="button" onClick={() => void signOut()}>
            Sign out
        </button>
    );
};

describe("AuthProvider", () => {
    /* Supabase's default ends every session the account has, so signing
       out on one device signed out all of them. */
    it("signs out this device only", async () => {
        const user = userEvent.setup();
        renderWithProviders(
            <AuthProvider>
                <SignOut />
            </AuthProvider>
        );

        await user.click(screen.getByRole("button", { name: "Sign out" }));

        expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    });

    describe("coming back from Google with an error", () => {
        const back = (session: unknown, path: string) => {
            window.history.replaceState(
                null,
                "",
                `${path}?error=server_error&error_description=x#error=server_error&sb=`
            );
            vi.mocked(supabase.auth.getSession).mockResolvedValueOnce({
                data: { session },
            } as never);
            renderWithProviders(
                <AuthProvider>
                    <Toasts />
                </AuthProvider>
            );
        };
        const said = "Couldn’t sign you in. Please try again.";
        const clean = () =>
            waitFor(() =>
                expect(window.location.search + window.location.hash).toBe("")
            );
        afterEach(() => window.history.replaceState(null, "", "/"));

        it("says so to someone who isn’t signed in", async () => {
            back(null, "/join");
            expect(await screen.findByText(said)).toBeInTheDocument();
            await clean();
        });

        it("says nothing to someone it did sign in", async () => {
            back({ user: { id: "u-1" } }, "/join");
            await clean();
            expect(screen.queryByText(said)).not.toBeInTheDocument();
        });

        it("tells a member confirming who they are in Settings", async () => {
            back({ user: { id: "u-1" } }, "/settings");
            expect(await screen.findByText(said)).toBeInTheDocument();
        });
    });

    describe("a session that changes without the button", () => {
        const mount = async () => {
            vi.mocked(supabase.auth.getSession).mockResolvedValueOnce({
                data: { session: { user: { id: "u-1" } } },
            } as never);
            const Who = () => <p>{useAuth().session?.user.id ?? "nobody"}</p>;
            const { queryClient } = renderWithProviders(
                <AuthProvider>
                    <Who />
                </AuthProvider>
            );
            await screen.findByText("u-1");
            queryClient.setQueryData(["shelf"], "u-1’s games");
            const change = vi.mocked(supabase.auth.onAuthStateChange).mock
                .lastCall![0] as (event: string, next: unknown) => void;
            return { queryClient, change };
        };

        it("drops the last member’s data when it ends", async () => {
            const { queryClient, change } = await mount();
            act(() => change("SIGNED_OUT", null));
            expect(queryClient.getQueryData(["shelf"])).toBeUndefined();
        });

        it("drops it when somebody else signs in", async () => {
            const { queryClient, change } = await mount();
            act(() => change("SIGNED_IN", { user: { id: "u-2" } }));
            expect(queryClient.getQueryData(["shelf"])).toBeUndefined();
        });

        it("keeps it when the same member’s session is renewed", async () => {
            const { queryClient, change } = await mount();
            act(() => change("TOKEN_REFRESHED", { user: { id: "u-1" } }));
            expect(queryClient.getQueryData(["shelf"])).toBe("u-1’s games");
        });
    });

    describe("offline", () => {
        afterEach(() => {
            vi.restoreAllMocks();
            localStorage.clear();
        });

        const Who = () => {
            const { session } = useAuth();
            return <p>{session?.user?.id ?? "signed out"}</p>;
        };

        /* An expired sign-in can't be refreshed offline and comes back empty:
           the member is still signed in, to see what's saved for them. */
        it("keeps the member signed in from the sign-in kept on the device", async () => {
            localStorage.setItem(
                "sb-test-auth-token",
                JSON.stringify({ access_token: "old", user: { id: "u-1" } })
            );
            vi.mocked(supabase.auth.getSession).mockResolvedValueOnce({
                data: { session: null },
            } as never);
            goOffline();

            renderWithProviders(
                <AuthProvider>
                    <Who />
                </AuthProvider>
            );

            expect(await screen.findByText("u-1")).toBeInTheDocument();
        });

        it("stays signed out online when there's no sign-in", async () => {
            vi.mocked(supabase.auth.getSession).mockResolvedValueOnce({
                data: { session: null },
            } as never);

            renderWithProviders(
                <AuthProvider>
                    <Who />
                </AuthProvider>
            );

            expect(await screen.findByText("signed out")).toBeInTheDocument();
        });
    });
});
