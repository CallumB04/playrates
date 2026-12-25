import { expect, it } from "vitest";
import { listSummary } from "./listKinds";

it("says which kind of list it is and how many games are on it", () => {
    expect(listSummary({ kind: "list", gameCount: 1 })).toBe("List of 1 game");
    expect(listSummary({ kind: "ranked", gameCount: 10 })).toBe(
        "Ranked list of 10 games"
    );
    expect(listSummary({ kind: "tier", gameCount: 0 })).toBe(
        "Tier list of 0 games"
    );
});
