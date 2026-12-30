import { expect, it } from "vitest";
import { onlineVisibilityOf } from "./onlineVisibility";

it("reads who sees someone online, or the old switch where that's all there is", () => {
    expect(
        onlineVisibilityOf({ onlineVisibility: "friends", hideOnline: true })
    ).toBe("friends");
    expect(onlineVisibilityOf({ hideOnline: true })).toBe("private");
    expect(onlineVisibilityOf({ hideOnline: false })).toBe("everyone");
});
