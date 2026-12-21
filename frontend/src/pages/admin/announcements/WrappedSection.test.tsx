import { describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { AdminWrapped } from "@playrates/shared";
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
    sentAt: null,
    emailed: false,
    ...over,
});

describe("WrappedSection", () => {
    it("can't be sent before Wrapped opens", async () => {
        server.use(
            http.get(`${API}/admin/wrapped`, () =>
                HttpResponse.json(status({ open: false }))
            )
        );
        renderWithProviders(<WrappedSection />);

        expect(
            await screen.findByRole("button", { name: "Send Wrapped 2026" })
        ).toBeDisabled();
        expect(screen.getByText(/opens to members on/)).toBeInTheDocument();
        expect(
            screen.queryByRole("link", { name: /Look over yours/ })
        ).toBeNull();
    });

    it("asks before sending, then sends and says it's out", async () => {
        let sent = false;
        server.use(
            http.get(`${API}/admin/wrapped`, () =>
                HttpResponse.json(
                    status(sent ? { sentAt: "2026-12-12T09:00:00Z" } : {})
                )
            ),
            http.post(`${API}/admin/wrapped/send`, () => {
                sent = true;
                return HttpResponse.json(
                    status({ sentAt: "2026-12-12T09:00:00Z", emailed: true })
                );
            })
        );
        renderWithProviders(<WrappedSection />);
        const user = userEvent.setup();

        expect(
            await screen.findByRole("link", { name: /Look over yours/ })
        ).toHaveAttribute("href", "/user/calbgyn/wrapped/2026");
        await user.click(
            screen.getByRole("button", { name: "Send Wrapped 2026" })
        );
        expect(sent).toBe(false);

        const ask = await screen.findByRole("dialog", {
            name: "Send PlayRates Wrapped 2026?",
        });
        await user.click(within(ask).getByRole("button", { name: "Send" }));

        expect(
            await screen.findByRole("button", { name: "Sent" })
        ).toBeDisabled();
        expect(sent).toBe(true);
        expect(
            screen.getByText(/news email hasn’t gone yet/)
        ).toBeInTheDocument();
    });
});
