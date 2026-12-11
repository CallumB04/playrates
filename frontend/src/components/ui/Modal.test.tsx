import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Modal from "./Modal";

/* Desktop unless a test says otherwise: a centred dialog with its X. */
const asWide = (wide: boolean) =>
    vi.spyOn(window, "matchMedia").mockImplementation(
        (query: string) =>
            ({
                matches: wide && query.includes("40rem"),
                media: query,
                onchange: null,
                addEventListener: vi.fn(),
                removeEventListener: vi.fn(),
                addListener: vi.fn(),
                removeListener: vi.fn(),
                dispatchEvent: vi.fn(),
            }) as MediaQueryList
    );

beforeEach(() => {
    asWide(true);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("Modal", () => {
    it("renders into a portal on document.body", () => {
        render(
            <Modal onClose={vi.fn()}>
                <p>content</p>
            </Modal>
        );

        const dialog = screen.getByRole("dialog");
        expect(dialog).toBeInTheDocument();
        // the backdrop is a direct child of body, not of the render container
        expect(dialog.parentElement?.parentElement).toBe(document.body);
    });

    it("is announced as a modal dialog", () => {
        render(
            <Modal onClose={vi.fn()} labelledBy="title">
                <h2 id="title">Delete Log</h2>
            </Modal>
        );

        const dialog = screen.getByRole("dialog");
        expect(dialog).toHaveAttribute("aria-modal", "true");
        expect(dialog).toHaveAttribute("aria-labelledby", "title");
    });

    it("closes on Escape", () => {
        const onClose = vi.fn();
        render(
            <Modal onClose={onClose}>
                <p>content</p>
            </Modal>
        );

        fireEvent.keyDown(document, { key: "Escape" });
        expect(onClose).toHaveBeenCalledOnce();
    });

    // A purchase can open over a picker: Escape shuts the purchase only.
    it("closes only the one on top on Escape", () => {
        const below = vi.fn();
        const above = vi.fn();
        const stack = (buying: boolean) => (
            <Modal onClose={() => below()}>
                <p>picker</p>
                {buying && (
                    <Modal onClose={above}>
                        <p>purchase</p>
                    </Modal>
                )}
            </Modal>
        );
        const { rerender } = render(stack(false));
        rerender(stack(true));
        // The one below drawing again doesn't put it back on top.
        rerender(stack(true));

        fireEvent.keyDown(document, { key: "Escape" });
        expect(above).toHaveBeenCalledOnce();
        expect(below).not.toHaveBeenCalled();
    });

    it("closes when the backdrop is pressed", () => {
        const onClose = vi.fn();
        render(
            <Modal onClose={onClose}>
                <p>content</p>
            </Modal>
        );

        fireEvent.mouseDown(screen.getByRole("dialog").parentElement!);
        expect(onClose).toHaveBeenCalledOnce();
    });

    it("stays open to Escape and the backdrop when it isn't dismissable", () => {
        const onClose = vi.fn();
        render(
            <Modal onClose={onClose} dismissable={false}>
                <p>content</p>
            </Modal>
        );

        fireEvent.keyDown(document, { key: "Escape" });
        fireEvent.mouseDown(screen.getByRole("dialog").parentElement!);
        expect(onClose).not.toHaveBeenCalled();
        expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
    });

    /** A click inside the panel must not bubble out and close the modal. */
    it("does not close when the panel itself is pressed", () => {
        const onClose = vi.fn();
        render(
            <Modal onClose={onClose}>
                <p>content</p>
            </Modal>
        );

        fireEvent.mouseDown(screen.getByRole("dialog"));
        expect(onClose).not.toHaveBeenCalled();
    });

    it("locks and restores body scrolling", () => {
        const { unmount } = render(
            <Modal onClose={vi.fn()}>
                <p>content</p>
            </Modal>
        );

        expect(document.body.style.overflow).toBe("hidden");
        unmount();
        expect(document.body.style.overflow).not.toBe("hidden");
    });

    it("lets the page scroll again only when the last one closes", () => {
        document.body.style.overflow = "auto";
        const stack = (buying: boolean) => (
            <Modal onClose={() => {}}>
                {buying && <Modal onClose={() => {}}>purchase</Modal>}
            </Modal>
        );
        const { rerender, unmount } = render(stack(true));
        rerender(stack(false));
        expect(document.body.style.overflow).toBe("hidden");

        rerender(stack(true));
        // Both at once, as saving a picker with a purchase open does.
        unmount();
        expect(document.body.style.overflow).toBe("auto");
    });

    it("renders a labelled close button by default", () => {
        render(
            <Modal onClose={vi.fn()}>
                <p>content</p>
            </Modal>
        );

        expect(screen.getByLabelText(/close/i)).toBeInTheDocument();
    });

    it("can omit the close button", () => {
        render(
            <Modal onClose={vi.fn()} showCloseButton={false}>
                <p>content</p>
            </Modal>
        );

        expect(screen.queryByLabelText(/close/i)).toBeNull();
    });

    it("merges the caller's classes onto the panel", () => {
        render(
            <Modal onClose={vi.fn()} className="w-[600px]">
                <p>content</p>
            </Modal>
        );

        const dialog = screen.getByRole("dialog");
        // The panel keeps its own skin and gains the caller's width.
        expect(dialog.className).toContain("shadow-modal");
        expect(dialog.className).toContain("w-[600px]");
        expect(dialog.previousElementSibling!.className).toContain(
            "bg-overlay-backdrop"
        );
    });

    /* A caller's max-w is for the dialog; on a phone it left the sheet short
       of the screen's edges. */
    it("spans the screen as a sheet whatever width the dialog asks for", () => {
        render(
            <Modal onClose={vi.fn()} className="w-full max-w-sm">
                <p>content</p>
            </Modal>
        );

        const dialog = screen.getByRole("dialog");
        expect(dialog.className).toContain("max-w-sm");
        expect(dialog.className).toContain("max-sm:max-w-none");
        expect(dialog.className).toContain("max-sm:w-full");
    });

    it("keeps Tab inside the dialog, going round from last to first", () => {
        render(
            <>
                <button>Behind</button>
                <Modal onClose={vi.fn()} showCloseButton={false}>
                    <button>First</button>
                    <button>Last</button>
                </Modal>
            </>
        );
        const dialog = screen.getByRole("dialog");
        const first = screen.getByRole("button", { name: "First" });
        const last = screen.getByRole("button", { name: "Last" });

        last.focus();
        fireEvent.keyDown(dialog, { key: "Tab" });
        expect(first).toHaveFocus();

        fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
        expect(last).toHaveFocus();
    });

    describe("as a sheet on a phone", () => {
        beforeEach(() => {
            asWide(false);
        });

        const sheet = (onClose = vi.fn(), props = {}) => {
            render(
                <Modal onClose={onClose} {...props}>
                    <p>content</p>
                </Modal>
            );
            const dialog = screen.getByRole("dialog");
            Object.defineProperty(dialog, "offsetHeight", { value: 800 });
            return { onClose, dialog };
        };
        const drag = (el: Element, from: number, to: number) => {
            fireEvent.touchStart(el, {
                touches: [{ clientX: 100, clientY: from }],
            });
            fireEvent.touchMove(el, {
                touches: [{ clientX: 100, clientY: (from + to) / 2 }],
            });
            fireEvent.touchMove(el, {
                touches: [{ clientX: 100, clientY: to }],
            });
            fireEvent.touchEnd(el, { touches: [] });
        };

        it("has a grab bar in place of the X, which closes it when tapped", () => {
            const { onClose } = sheet();
            const bar = screen.getByRole("button", { name: "Close" });
            expect(bar).toHaveAttribute("data-sheet-handle");

            fireEvent.click(bar);
            expect(onClose).toHaveBeenCalledOnce();
        });

        it("goes when pulled down past a quarter of itself", () => {
            const { onClose, dialog } = sheet();
            drag(screen.getByRole("button", { name: "Close" }), 10, 400);
            expect(onClose).toHaveBeenCalledOnce();
            expect(dialog).toBeInTheDocument();
        });

        it("springs back from a short, slow pull", () => {
            const { onClose, dialog } = sheet();
            const now = vi.spyOn(Date, "now");
            now.mockReturnValue(1000);
            fireEvent.touchStart(dialog, {
                touches: [{ clientX: 100, clientY: 100 }],
            });
            fireEvent.touchMove(dialog, {
                touches: [{ clientX: 100, clientY: 160 }],
            });
            expect(dialog.style.transform).toBe("translateY(60px)");
            now.mockReturnValue(3000);
            fireEvent.touchEnd(dialog, { touches: [] });

            expect(onClose).not.toHaveBeenCalled();
            expect(dialog.style.transform).toBe("translateY(0px)");
            now.mockRestore();
        });

        it("dims the page behind it as it's pulled, never the sheet itself", () => {
            const { dialog } = sheet();
            fireEvent.touchStart(dialog, {
                touches: [{ clientX: 100, clientY: 100 }],
            });
            fireEvent.touchMove(dialog, {
                touches: [{ clientX: 100, clientY: 500 }],
            });
            const veil = dialog.previousElementSibling as HTMLElement;
            expect(veil.style.opacity).toBe("0.5");
            expect(dialog.parentElement!.style.opacity).toBe("");
            expect(dialog.style.opacity).toBe("");
        });

        it("scrolls its content rather than moving, when scrolled down", () => {
            const { onClose, dialog } = sheet();
            dialog.scrollTop = 200;
            drag(dialog, 10, 600);
            expect(onClose).not.toHaveBeenCalled();
            expect(dialog.style.transform).toBe("");
        });

        it("leaves a swipe across alone", () => {
            const { onClose, dialog } = sheet();
            fireEvent.touchStart(dialog, {
                touches: [{ clientX: 10, clientY: 10 }],
            });
            fireEvent.touchMove(dialog, {
                touches: [{ clientX: 200, clientY: 40 }],
            });
            fireEvent.touchEnd(dialog, { touches: [] });
            expect(onClose).not.toHaveBeenCalled();
        });

        it("has no bar, and can't be pulled away, where it must be answered", () => {
            const { onClose, dialog } = sheet(vi.fn(), { grabbable: false });
            expect(
                dialog.querySelector("[data-sheet-handle]")
            ).not.toBeInTheDocument();
            drag(dialog, 10, 600);
            expect(onClose).not.toHaveBeenCalled();
        });
    });
});
