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
        fireEvent.click(screen.getByRole("button", { name: "Page 4" }));

        expect(pagination.next).toHaveBeenCalled();
        expect(pagination.setPage).toHaveBeenCalledWith(4);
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

    it("shows nothing for a single page", () => {
        const { container } = render(
            <Pagination pagination={state({ pageCount: 1 })} />
        );
        expect(container).toBeEmptyDOMElement();
    });
});
