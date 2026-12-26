import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { AdminWrapped, AdminWrappedAudience } from "@playrates/shared";
import { server } from "../../../test/msw/server";
import { renderWithProviders } from "../../../test/renderWithProviders";
import WrappedSection from "./WrappedSection";

vi.mock("../../../contexts/AuthContext", () => ({
    useAuth: () => ({ user: { username: "calbgyn" } }),
}));

const API = "http://localhost:3000/api/v1";

const status = (over: Partial<AdminWrapped>): AdminWrapped => ({
    year: 2026,
    opensOn: "2026-12-10",
    open: true,
    publishedAt: null,
    emailed: false,
    ...over,
});

const reaches = (audience: AdminWrappedAudience) =>
    http.get(`${API}/admin/wrapped/audience`, () =>
        HttpResponse.json(audience)
    );

describe("WrappedSection", () => {
    beforeEach(() => {
        server.use(
            reaches({
                members: 75,
                notified: ["halcyon"],
                emailed: ["halcyon", "newcomer"],
            })
        );
    });

    it("says how many publishing would reach, and who, before asking", async () => {
        server.use(
            http.get(`${API}/admin/wrapped`, () =>
                HttpResponse.json(status({}))
            )
        );
        renderWithProviders(<WrappedSection />);
        const user = userEvent.setup();

        expect(await screen.findByText(/75 members/)).toBeInTheDocument();
        expect(
            screen.getByRole("button", { name: "Would be notified: see who" })
        ).toBeInTheDocument();
        await user.click(
            screen.getByRole("button", { name: "Would be emailed: see who" })
        );
        const who = await screen.findByRole("dialog", {
            name: "Would be emailed, 2",
        });
        expect(
            within(who).getByRole("link", { name: "newcomer" })
        ).toHaveAttribute("href", "/user/newcomer");
        await user.keyboard("{Escape}");

        await user.click(screen.getByRole("button", { name: "Publish" }));
        expect(
            await screen.findByText(
                "1 member gets a notification and 2 members get the email, right away. It can’t be taken back."
            )
        ).toBeInTheDocument();
    });

    it("says who was reached once it's published", async () => {
        server.use(
            http.get(`${API}/admin/wrapped`, () =>
                HttpResponse.json(
                    status({
                        publishedAt: "2026-12-12T09:00:00Z",
                        emailed: true,
                    })
                )
            )
        );
        renderWithProviders(<WrappedSection />);

        expect(
            await screen.findByRole("button", { name: "Notified: see who" })
        ).toBeInTheDocument();
        expect(screen.getByText("Emailed")).toBeInTheDocument();
        expect(screen.getByText("Published 12 Dec 2026")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Publish" })).toBeNull();
    });

    it("can still be published when the numbers don't load", async () => {
        server.use(
            http.get(`${API}/admin/wrapped`, () =>
                HttpResponse.json(status({}))
            ),
            http.get(`${API}/admin/wrapped/audience`, () =>
                HttpResponse.json({}, { status: 404 })
            )
        );
        renderWithProviders(<WrappedSection />);

        expect(
            await screen.findByRole("button", { name: "Publish" })
        ).toBeEnabled();
        expect(screen.queryByText("Would be notified")).toBeNull();
    });

    it("can't be published before Wrapped opens", async () => {
        server.use(
            http.get(`${API}/admin/wrapped`, () =>
                HttpResponse.json(status({ open: false }))
            )
        );
        renderWithProviders(<WrappedSection />);

        expect(
            await screen.findByRole("button", { name: "Publish" })
        ).toBeDisabled();
        expect(screen.getByText("Opens 10 Dec 2026")).toBeInTheDocument();
        expect(screen.queryByRole("link", { name: /See yours/ })).toBeNull();
    });

    it("asks before publishing, then publishes and says it's out", async () => {
        let sent = false;
        server.use(
            http.get(`${API}/admin/wrapped`, () =>
                HttpResponse.json(
                    status(
                        sent
                            ? {
                                  publishedAt: "2026-12-12T09:00:00Z",
                                  emailed: true,
                              }
                            : {}
                    )
                )
            ),
            http.post(`${API}/admin/wrapped/publish`, () => {
                sent = true;
                return HttpResponse.json(
                    status({
                        publishedAt: "2026-12-12T09:00:00Z",
                        emailed: true,
                    })
                );
            })
        );
        renderWithProviders(<WrappedSection />);
        const user = userEvent.setup();

        expect(
            await screen.findByRole("link", { name: /See yours/ })
        ).toHaveAttribute("href", "/user/calbgyn/wrapped/2026");
        await user.click(screen.getByRole("button", { name: "Publish" }));
        expect(sent).toBe(false);

        const ask = await screen.findByRole("dialog", {
            name: "Publish PlayRates Wrapped 2026?",
        });
        await user.click(within(ask).getByRole("button", { name: "Publish" }));

        expect(
            await screen.findByText("Published 12 Dec 2026")
        ).toBeInTheDocument();
        await waitFor(() =>
            expect(
                screen.queryByRole("button", { name: /Publish|Send/ })
            ).toBeNull()
        );
        expect(sent).toBe(true);
    });

    it("lets the admin send the email when it failed as they published", async () => {
        let emailed = false;
        server.use(
            http.get(`${API}/admin/wrapped`, () =>
                HttpResponse.json(
                    status({ publishedAt: "2026-12-12T09:00:00Z", emailed })
                )
            ),
            http.post(`${API}/admin/wrapped/publish`, () => {
                emailed = true;
                return HttpResponse.json(
                    status({ publishedAt: "2026-12-12T09:00:00Z", emailed })
                );
            })
        );
        renderWithProviders(<WrappedSection />);
        const user = userEvent.setup();

        expect(await screen.findByText("Not sent")).toBeInTheDocument();
        await user.click(
            screen.getByRole("button", { name: "Send the email" })
        );
        const ask = await screen.findByRole("dialog", {
            name: "Email PlayRates Wrapped 2026?",
        });
        expect(
            await within(ask).findByText(
                "2 members get the email, right away. It can’t be taken back."
            )
        ).toBeInTheDocument();
        await user.click(within(ask).getByRole("button", { name: "Send" }));

        expect(
            await screen.findByText("Published 12 Dec 2026")
        ).toBeInTheDocument();
        await waitFor(() =>
            expect(
                screen.queryByRole("button", { name: /Publish|Send/ })
            ).toBeNull()
        );
    });
});
