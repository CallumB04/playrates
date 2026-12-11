import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import OfflineBanner from "./OfflineBanner";
import { goOffline, goOnline } from "../../test/offline";

afterEach(() => vi.restoreAllMocks());

describe("OfflineBanner", () => {
    it("says the device is offline, what's shown, and why changes are off, until it's back", () => {
        render(<OfflineBanner />);
        expect(screen.queryByRole("status")).not.toBeInTheDocument();

        goOffline();
        const banner = screen.getByRole("status");
        expect(banner).toHaveTextContent("You’re offline.");
        expect(banner).toHaveTextContent("what’s saved on this device");
        expect(banner).toHaveTextContent(
            "changes are off until you’re back online"
        );

        goOnline();
        expect(screen.queryByRole("status")).not.toBeInTheDocument();
    });
});
