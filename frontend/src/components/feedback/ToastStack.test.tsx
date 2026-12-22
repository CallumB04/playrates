import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    useNotify,
    type NotificationSeverity,
    type NotificationType,
} from "../../contexts/NotificationContext";
import { NotificationProvider } from "../../contexts/NotificationProvider";
import { DWELL_MS, OFFER_DWELL_MS } from "../../contexts/notificationQueue";
import ToastStack from "./ToastStack";
import Modal from "../ui/Modal";
import { EXIT_MS } from "./Toast";

const Raise = ({
    text,
    type = "success",
    severity,
}: {
    text: string;
    type?: NotificationType;
    severity?: NotificationSeverity;
}) => {
    const notify = useNotify();
    return (
        <button type="button" onClick={() => notify(text, type, severity)}>
            raise {text}
        </button>
    );
};

const renderStack = (triggers: React.ReactNode) =>
    render(
        <NotificationProvider>
            {triggers}
            <ToastStack />
        </NotificationProvider>
    );

const raise = async (text: string) =>
    await userEvent.click(
        screen.getByRole("button", { name: `raise ${text}` })
    );

const advance = async (ms: number) => {
    await act(async () => {
        vi.advanceTimersByTime(ms);
    });
};

/** The exit is only scheduled once the dwell has run, so it needs its own tick. */
const advanceThenExit = async (ms: number) => {
    await advance(ms);
    await advance(EXIT_MS);
};

const visible = () =>
    screen.getByRole("list", { name: "Notifications" }).textContent;

describe("ToastStack", () => {
    beforeEach(() => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("keeps a toast with something to do until it's done", async () => {
        const share = vi.fn();
        const Offer = () => {
            const notify = useNotify();
            return (
                <button
                    type="button"
                    onClick={() =>
                        notify("New badge", "success", undefined, {
                            label: "Share",
                            onClick: share,
                        })
                    }
                >
                    raise offer
                </button>
            );
        };
        renderStack(<Offer />);
        await raise("offer");

        await advanceThenExit(DWELL_MS.high! * 2);
        expect(screen.getByText("New badge")).toBeInTheDocument();

        await userEvent.click(screen.getByRole("button", { name: "Share" }));
        expect(share).toHaveBeenCalledOnce();
        await advance(EXIT_MS);
        expect(screen.queryByText("New badge")).not.toBeInTheDocument();
    });

    it("shows a raised toast", async () => {
        renderStack(<Raise text="Entry saved" />);
        await raise("Entry saved");

        expect(screen.getByText("Entry saved")).toBeInTheDocument();
    });

    it("announces an error assertively and anything else politely", async () => {
        renderStack(
            <>
                <Raise text="Saved" />
                <Raise text="Failed" type="error" />
            </>
        );
        await raise("Saved");
        await raise("Failed");

        expect(screen.getByRole("status")).toHaveTextContent("Saved");
        expect(screen.getByRole("alert")).toHaveTextContent("Failed");
    });

    it("lets an offer to share go once it has had its time", async () => {
        const Offer = () => {
            const notify = useNotify();
            return (
                <button
                    type="button"
                    onClick={() =>
                        notify("New badge", "success", undefined, {
                            label: "Share",
                            dwell: OFFER_DWELL_MS,
                            onClick: () => {},
                        })
                    }
                >
                    raise offer
                </button>
            );
        };
        renderStack(<Offer />);
        await raise("offer");

        await advance(OFFER_DWELL_MS - 1000);
        expect(screen.getByText("New badge")).toBeInTheDocument();
        await advanceThenExit(1000);
        expect(screen.queryByText("New badge")).not.toBeInTheDocument();
    });

    it("holds its clock while the pointer is on it", async () => {
        renderStack(<Raise text="Entry saved" />);
        await raise("Entry saved");

        await userEvent.hover(screen.getByText("Entry saved"));
        await advanceThenExit(DWELL_MS.low! * 3);
        expect(screen.getByText("Entry saved")).toBeInTheDocument();

        await userEvent.unhover(screen.getByText("Entry saved"));
        await advanceThenExit(DWELL_MS.low!);
        expect(screen.queryByText("Entry saved")).not.toBeInTheDocument();
    });

    it("clears itself once its dwell runs out", async () => {
        renderStack(<Raise text="Entry saved" />);
        await raise("Entry saved");

        await advanceThenExit(DWELL_MS.low!);

        expect(screen.queryByText("Entry saved")).not.toBeInTheDocument();
    });

    it("keeps a critical toast until it is dismissed by hand", async () => {
        renderStack(
            <Raise text="Note lost" type="error" severity="critical" />
        );
        await raise("Note lost");

        await advance(60_000);
        expect(screen.getByText("Note lost")).toBeInTheDocument();

        await userEvent.click(
            screen.getByRole("button", { name: "Dismiss notification" })
        );
        await advance(EXIT_MS);

        expect(screen.queryByText("Note lost")).not.toBeInTheDocument();
    });

    it("drains the line on a toast with a clock, and holds it on one without", async () => {
        renderStack(
            <>
                <Raise text="Saved" />
                <Raise text="Note lost" type="error" severity="critical" />
            </>
        );
        // Portalled beside the app, so read from the stack itself.
        const lines = () => [
            ...screen
                .getByRole("list", { name: "Notifications" })
                .querySelectorAll("span[aria-hidden]"),
        ];

        await raise("Saved");
        expect(lines()[0]).toHaveClass("animate-toast-countdown");
        expect(lines()[0]).toHaveStyle({
            animationDuration: `${DWELL_MS.low}ms`,
        });

        // Oldest first, so the critical one is the second line.
        await raise("Note lost");
        expect(lines()).toHaveLength(2);
        expect(lines()[1]).not.toHaveClass("animate-toast-countdown");
    });

    it("pushes the oldest out when a fourth arrives", async () => {
        renderStack(
            <>
                <Raise text="One" />
                <Raise text="Two" />
                <Raise text="Three" />
                <Raise text="Four" />
            </>
        );

        for (const text of ["One", "Two", "Three", "Four"]) await raise(text);

        // Still mounted while it plays its exit, then gone.
        expect(screen.getByText("One")).toBeInTheDocument();
        await advance(EXIT_MS);

        expect(visible()).toBe("TwoThreeFour");
    });

    it("sits over a popup's backdrop, so a failure inside one is seen", async () => {
        const layer = (el: Element | null) =>
            Number(/\bz-\[?(\d+)\]?/.exec(el?.className ?? "")?.[1]);
        render(
            <NotificationProvider>
                <Modal onClose={() => {}} labelledBy="t">
                    <h2 id="t">A popup</h2>
                </Modal>
                <ToastStack />
            </NotificationProvider>
        );
        const backdrop = screen.getByRole("dialog").closest(".fixed");

        expect(
            layer(screen.getByRole("list", { name: "Notifications" }))
        ).toBeGreaterThan(layer(backdrop));
        // A phone's popup is a sheet with its buttons at the bottom.
        await act(async () => {});
        expect(
            screen.getByRole("list", { name: "Notifications" })
        ).toHaveAttribute("data-placement", "top");
    });
});
