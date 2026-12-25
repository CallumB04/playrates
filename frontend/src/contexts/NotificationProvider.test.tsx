import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { NotificationProvider } from "./NotificationProvider";
import { useNotificationState, useNotify } from "./NotificationContext";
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

describe("useNotify", () => {
    it("doesn’t redraw whatever can raise a toast when one is raised", () => {
        const renders = vi.fn();
        let raise = () => {};
        const Page = () => {
            const notify = useNotify();
            raise = () => notify("Saved", "success");
            renders();
            return null;
        };
        const Stack = () => (
            <p>{useNotificationState().toasts.length} showing</p>
        );
        render(
            <NotificationProvider>
                <Page />
                <Stack />
            </NotificationProvider>
        );
        renders.mockClear();

        act(() => raise());
        expect(screen.getByText("1 showing")).toBeInTheDocument();
        expect(renders).not.toHaveBeenCalled();
    });
});
