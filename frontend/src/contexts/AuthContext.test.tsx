import { afterEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../test/renderWithProviders";
import { supabase } from "../lib/supabase";
import { useAuth } from "./AuthContext";
import { AuthProvider } from "./AuthProvider";
import { goOffline } from "../test/offline";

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
