import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { PaginationState } from "../../hooks/usePagination";
import Pagination from "./Pagination";

const state = (overrides: Partial<PaginationState> = {}): PaginationState => ({
    page: 2,
    pageCount: 5,
    total: 100,
    perPage: 20,
    canPrev: true,
    canNext: true,
    next: vi.fn(),
    prev: vi.fn(),
    setPage: vi.fn(),
    slice: (items) => items,
    ...overrides,
});

describe("Pagination", () => {
    afterEach(() => vi.restoreAllMocks());

    it("goes to the page and back to the top of the page", () => {
        const scroll = vi
            .spyOn(window, "scrollTo")
            .mockImplementation(() => {});
        const pagination = state();
        render(<Pagination pagination={pagination} />);

        fireEvent.click(screen.getByRole("button", { name: "Next page" }));
        fireEvent.click(screen.getByRole("button", { name: "Page 2" }));

        expect(pagination.next).toHaveBeenCalled();
        expect(pagination.setPage).toHaveBeenCalledWith(2);
        expect(scroll).toHaveBeenCalledTimes(2);
        expect(scroll).toHaveBeenCalledWith({ top: 0, behavior: "instant" });
    });

    it("leaves the page where it is when told to, as in a popup", () => {
        const scroll = vi
            .spyOn(window, "scrollTo")
            .mockImplementation(() => {});
        const pagination = state();
        render(<Pagination pagination={pagination} scrollToTop={false} />);

        fireEvent.click(screen.getByRole("button", { name: "Previous page" }));

        expect(pagination.prev).toHaveBeenCalled();
        expect(scroll).not.toHaveBeenCalled();
    });

    it("jumps to the first and last pages, and greys the ends it's at", () => {
        const pagination = state();
        const { rerender } = render(<Pagination pagination={pagination} />);
        vi.spyOn(window, "scrollTo").mockImplementation(() => {});

        fireEvent.click(screen.getByRole("button", { name: "First page" }));
        fireEvent.click(screen.getByRole("button", { name: "Last page" }));
        expect(pagination.setPage).toHaveBeenCalledWith(1);
        expect(pagination.setPage).toHaveBeenCalledWith(5);

        rerender(
            <Pagination pagination={state({ page: 5, canNext: false })} />
        );
        expect(
            screen.getByRole("button", { name: "Last page" })
        ).toBeDisabled();
        expect(
            screen.getByRole("button", { name: "First page" })
        ).toBeEnabled();
    });

    it("shows the pages around this one on a wide enough phone, and gaps from sm up", () => {
        const widths = (min: number) =>
            vi.spyOn(window, "matchMedia").mockImplementation(
                (query: string) =>
                    ({
                        matches: Number(query.match(/[\d.]+/)![0]) <= min,
                        addEventListener: () => {},
                        removeEventListener: () => {},
                    }) as unknown as MediaQueryList
            );
        const pages = () =>
            screen
                .getAllByRole("button", { name: /^Page / })
                .map((b) => b.textContent);

        widths(23);
        const { unmount } = render(
            <Pagination pagination={state({ page: 5, pageCount: 20 })} />
        );
        expect(pages()).toEqual(["4", "5", "6"]);
        unmount();

        widths(40);
        render(<Pagination pagination={state({ page: 5, pageCount: 20 })} />);
        expect(pages()).toEqual(["1", "4", "5", "6", "20"]);
    });

    it("shows nothing for a single page", () => {
        const { container } = render(
            <Pagination pagination={state({ pageCount: 1 })} />
        );
        expect(container).toBeEmptyDOMElement();
    });
});
