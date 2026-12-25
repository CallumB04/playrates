import { describe, expect, it } from "vitest";
import { errorText } from "../../src/lib/errorText.js";

describe("errorText", () => {
  it("gives an Error's message", () => {
    expect(errorText(new Error("provider down"))).toBe("provider down");
  });

  it("gives a database error's message and code, which come as a plain object", () => {
    expect(
      errorText({
        code: "57014",
        message: "canceling statement due to statement timeout",
        details: null,
        hint: null,
      }),
    ).toBe("canceling statement due to statement timeout (57014)");
    expect(errorText({ message: "fetch failed", code: "" })).toBe(
      "fetch failed",
    );
  });

  it("shows what's in an object that has no message", () => {
    expect(errorText({ status: 502 })).toBe('{"status":502}');
  });

  it("gives anything else as text", () => {
    expect(errorText("gone")).toBe("gone");
    expect(errorText(null)).toBe("null");
  });
});
