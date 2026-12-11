import { act } from "@testing-library/react";
import { vi } from "vitest";

/** Says the device has no connection, as the browser does, events and all.
 *  Undone by vi.restoreAllMocks(), then goOnline() tells listeners. */
export const goOffline = () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    act(() => {
        window.dispatchEvent(new Event("offline"));
    });
};

export const goOnline = () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
    act(() => {
        window.dispatchEvent(new Event("online"));
    });
};
