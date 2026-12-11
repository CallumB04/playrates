import { describe, expect, it } from "vitest";
import { mayDrag, readGesture, releaseSpeed, shouldDismiss } from "./sheetDrag";

const el = (html: string) => {
    document.body.innerHTML = html;
    return document.querySelector("[data-start]");
};

describe("mayDrag", () => {
    it("always drags from the grab bar, scrolled or not", () => {
        expect(mayDrag(null, { fromHandle: true, scrollTop: 400 })).toBe(true);
    });

    it("drags from the content only with the sheet at its top", () => {
        const button = el("<button data-start>Save</button>");
        expect(mayDrag(button, { fromHandle: false, scrollTop: 0 })).toBe(true);
        expect(mayDrag(button, { fromHandle: false, scrollTop: 1 })).toBe(
            false
        );
    });

    it("leaves fields, sliders and anything marked off to their own gestures", () => {
        for (const html of [
            "<input data-start />",
            "<textarea data-start></textarea>",
            '<div contenteditable="true"><p data-start>x</p></div>',
            '<div role="slider"><span data-start></span></div>',
            '<div data-sheet-drag="off"><span data-start></span></div>',
        ]) {
            expect(
                mayDrag(el(html), { fromHandle: false, scrollTop: 0 }),
                html
            ).toBe(false);
        }
    });
});

describe("readGesture", () => {
    it("waits until the finger has really moved", () => {
        expect(readGesture(3, 5)).toBe("undecided");
    });

    it("drags when the finger goes down more than across", () => {
        expect(readGesture(4, 20)).toBe("drag");
    });

    it("leaves a swipe across, or a push up, alone", () => {
        expect(readGesture(30, 10)).toBe("other");
        expect(readGesture(2, -20)).toBe("other");
    });
});

describe("shouldDismiss", () => {
    it("closes past a quarter of the sheet", () => {
        expect(shouldDismiss({ distance: 210, height: 800, speed: 0 })).toBe(
            true
        );
        expect(shouldDismiss({ distance: 190, height: 800, speed: 0 })).toBe(
            false
        );
    });

    it("closes on a quick flick, however short", () => {
        expect(shouldDismiss({ distance: 60, height: 800, speed: 0.8 })).toBe(
            true
        );
    });

    it("springs back from a nudge, however quick", () => {
        expect(shouldDismiss({ distance: 10, height: 800, speed: 2 })).toBe(
            false
        );
    });
});

describe("releaseSpeed", () => {
    it("reads the speed from the last moments, not the whole drag", () => {
        const samples = [
            { y: 0, at: 0 },
            { y: 40, at: 1000 },
            { y: 80, at: 1050 },
            { y: 120, at: 1100 },
        ];
        expect(releaseSpeed(samples, 1110)).toBeCloseTo(0.8);
    });

    it("is nought once the finger has come to rest", () => {
        expect(
            releaseSpeed(
                [
                    { y: 0, at: 0 },
                    { y: 60, at: 20 },
                ],
                500
            )
        ).toBe(0);
    });

    it("is nought with nothing to go on", () => {
        expect(releaseSpeed([], 0)).toBe(0);
        expect(releaseSpeed([{ y: 10, at: 5 }], 5)).toBe(0);
    });
});
