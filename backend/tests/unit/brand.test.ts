import { LOGO_COLOURS, LOGO_MARK, logoSvg } from "@playrates/shared";
import { describe, expect, it } from "vitest";

const ringFill = (svg: string) =>
  svg.match(new RegExp(`fill="(#[0-9a-f]{6})" d="${LOGO_MARK.ring}"`))?.[1];

describe("logoSvg", () => {
  it.each(["light", "dark", "purple"] as const)(
    "draws the P of the name in the letters' colour on %s",
    (ground) => {
      const svg = logoSvg("wordmark", ground);
      expect(ringFill(svg)).toBe(LOGO_COLOURS[ground].letters);
      expect(svg).toContain(`fill="${LOGO_COLOURS[ground].dot}"`);
    },
  );

  it("keeps the mark by itself purple", () => {
    expect(ringFill(logoSvg("mark", "light"))).toBe(LOGO_COLOURS.light.ring);
    expect(ringFill(logoSvg("mark", "dark"))).toBe(LOGO_COLOURS.dark.ring);
  });
});
