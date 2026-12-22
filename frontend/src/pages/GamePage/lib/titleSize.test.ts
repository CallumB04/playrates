import { describe, expect, it } from "vitest";
import { titleSize } from "./titleSize";

describe("titleSize", () => {
    it("steps a long name down, so it fits beside a phone's cover", () => {
        expect(titleSize("Hades")).toContain("text-[27px]");
        expect(titleSize("The Witcher 3: Wild Hunt Edition")).toContain(
            "text-[22px]"
        );
        expect(
            titleSize(
                "The Legend of Zelda: Tears of the Kingdom – Nintendo Switch 2 Edition"
            )
        ).toContain("text-[19px]");
    });

    it("goes by the longest word too, which can't wrap", () => {
        expect(titleSize("Counterstrike")).toContain("text-[22px]");
        expect(titleSize("Phantasmagorically")).toContain("text-[19px]");
    });
});
