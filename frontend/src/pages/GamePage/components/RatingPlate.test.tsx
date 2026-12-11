import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import RatingPlate from "./RatingPlate";
import { BUCKET_COUNT, bucketOf } from "../lib/ratingBuckets";

/** Twenty empty buckets with a single rating in the one covering `rating`. */
const only = (rating: number): number[] => {
    const buckets = new Array<number>(BUCKET_COUNT).fill(0);
    buckets[bucketOf(rating)] = 1;
    return buckets;
};

const barsDrawn = (container: HTMLElement): number[] =>
    [...container.querySelectorAll("[role=img] span")]
        .map((el, i) => (el.classList.contains("bg-brand") ? i + 1 : 0))
        .filter(Boolean);

describe("RatingPlate", () => {
    it("draws a rating in its own bar, counting from 0.5", () => {
        for (const [rating, bar] of [
            [0.5, 1],
            [9.5, 19],
            [10, 20],
        ] as const) {
            const { container, unmount } = render(
                <RatingPlate
                    average={rating}
                    ratingCount={1}
                    buckets={only(rating)}
                />
            );
            expect(barsDrawn(container)).toEqual([bar]);
            unmount();
        }
    });

    it("says how many ratings there are, and the median with them", () => {
        const { container } = render(
            <RatingPlate average={9.5} ratingCount={1} buckets={only(9.5)} />
        );
        expect(container).toHaveTextContent("1 rating · median 9.5");
    });

    it("keeps its shape with nothing to chart", () => {
        const { container } = render(
            <RatingPlate
                average={null}
                ratingCount={0}
                buckets={new Array<number>(BUCKET_COUNT).fill(0)}
            />
        );
        expect(container).toHaveTextContent("No ratings yet");
        expect(container.querySelectorAll("[role=img] span")).toHaveLength(
            BUCKET_COUNT
        );
        expect(barsDrawn(container)).toEqual([]);
    });

    describe("reading a bar", () => {
        /* 4 ratings of 8.5, 1 of 10: 5 in all. */
        const buckets = new Array<number>(BUCKET_COUNT).fill(0);
        buckets[bucketOf(8.5)] = 4;
        buckets[bucketOf(10)] = 1;
        const plot = (container: HTMLElement) =>
            container.querySelector<HTMLElement>("[tabindex]")!;
        /* jsdom lays nothing out, so give the plot 200px to point across. */
        const sized = (el: HTMLElement) => {
            el.getBoundingClientRect = () =>
                ({ left: 0, width: 200 }) as DOMRect;
            return el;
        };

        it("shows who gave the rating under a mouse, and their share", () => {
            const { container } = render(
                <RatingPlate average={8.8} ratingCount={5} buckets={buckets} />
            );
            // 8.5 is the 17th bar: 165px across 200.
            fireEvent.pointerMove(sized(plot(container)), {
                clientX: 165,
                pointerType: "mouse",
            });
            const tip = screen.getByRole("tooltip");
            expect(tip).toHaveTextContent("Rated 8.5");
            expect(tip).toHaveTextContent("4 people · 80%");

            fireEvent.pointerLeave(plot(container), { pointerType: "mouse" });
            expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
        });

        it("shows it on a tap, since a phone can't hover", () => {
            const { container } = render(
                <RatingPlate average={8.8} ratingCount={5} buckets={buckets} />
            );
            fireEvent.pointerDown(sized(plot(container)), {
                clientX: 199,
                pointerType: "touch",
            });
            expect(screen.getByRole("tooltip")).toHaveTextContent(
                "1 person · 20%"
            );
        });

        it("ignores a finger dragging past, which is someone scrolling", () => {
            const { container } = render(
                <RatingPlate average={8.8} ratingCount={5} buckets={buckets} />
            );
            fireEvent.pointerMove(sized(plot(container)), {
                clientX: 165,
                pointerType: "touch",
            });
            expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
        });

        it("starts at the median from the keyboard and steps with the arrows", () => {
            const { container } = render(
                <RatingPlate average={8.8} ratingCount={5} buckets={buckets} />
            );
            fireEvent.focus(plot(container));
            expect(screen.getByRole("tooltip")).toHaveTextContent("Rated 8.5");
            expect(plot(container)).toHaveAttribute(
                "aria-describedby",
                screen.getByRole("tooltip").id
            );

            fireEvent.keyDown(plot(container), { key: "ArrowRight" });
            expect(screen.getByRole("tooltip")).toHaveTextContent(
                "Rated 9No one yet · 0%"
            );
            fireEvent.keyDown(plot(container), { key: "End" });
            expect(screen.getByRole("tooltip")).toHaveTextContent("Rated 10");
            fireEvent.keyDown(plot(container), { key: "ArrowRight" });
            expect(screen.getByRole("tooltip")).toHaveTextContent("Rated 10");
            fireEvent.keyDown(plot(container), { key: "Home" });
            expect(screen.getByRole("tooltip")).toHaveTextContent(
                "Rated 0.5No one yet"
            );
            fireEvent.keyDown(plot(container), { key: "ArrowLeft" });
            expect(screen.getByRole("tooltip")).toHaveTextContent(
                "Rated 0.5No one yet"
            );
            fireEvent.keyDown(plot(container), { key: "Tab" });
            expect(screen.getByRole("tooltip")).toHaveTextContent(
                "Rated 0.5No one yet"
            );

            fireEvent.keyDown(plot(container), { key: "Escape" });
            expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
            fireEvent.keyDown(plot(container), { key: "ArrowLeft" });
            expect(screen.getByRole("tooltip")).toHaveTextContent(
                "Rated 8No one yet"
            );
            fireEvent.blur(plot(container));
            expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
        });

        it("offers nothing to read when no one has rated the game", () => {
            const { container } = render(
                <RatingPlate
                    average={null}
                    ratingCount={0}
                    buckets={new Array<number>(BUCKET_COUNT).fill(0)}
                />
            );
            expect(container.querySelector("[tabindex]")).toBeNull();
        });
    });
});
