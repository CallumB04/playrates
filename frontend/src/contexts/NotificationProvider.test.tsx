import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { NotificationProvider } from "./NotificationProvider";
import { useNotificationState } from "./NotificationContext";
import { goOffline } from "../test/offline";

afterEach(() => vi.restoreAllMocks());

const Raise = ({ type }: { type: "error" | "success" }) => {
    const { notify, toasts } = useNotificationState();
    useEffect(() => notify("Couldn’t save your log", type), [notify, type]);
    return (
        <ul>
            {toasts.map((t) => (
                <li key={t.id}>{t.text}</li>
            ))}
        </ul>
    );
};

describe("NotificationProvider offline", () => {
    it("says a failure offline was for being offline, whatever the screen called it", () => {
        goOffline();
        render(
            <NotificationProvider>
                <Raise type="error" />
            </NotificationProvider>
        );
        expect(screen.getByRole("listitem")).toHaveTextContent(
            "You’re offline, so that didn’t go through. Changes are off until you’re back online."
        );
    });

    it("leaves other toasts, and every toast online, as they were", () => {
        render(
            <NotificationProvider>
                <Raise type="error" />
            </NotificationProvider>
        );
        expect(screen.getByRole("listitem")).toHaveTextContent(
            "Couldn’t save your log"
        );
    });
});
