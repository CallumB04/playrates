import { describe, expect, it } from "vitest";
import { toExcerpt, type RichTextDoc } from "@playrates/shared";

const doc = (...lines: string[]): RichTextDoc => ({
  type: "doc",
  content: lines.map((text) => ({
    type: "paragraph",
    content: [{ type: "text", text }],
  })),
});

describe("toExcerpt", () => {
  it("leaves a message that fits alone", () => {
    expect(toExcerpt(doc("Short and sweet."), 140)).toBe("Short and sweet.");
    expect(toExcerpt(doc("x".repeat(20)), 20)).toBe("x".repeat(20));
  });

  it("ends a cut message with an ellipsis, within the limit", () => {
    const excerpt = toExcerpt(doc("word ".repeat(60)), 140);
    expect(excerpt.endsWith("…")).toBe(true);
    expect(excerpt.length).toBeLessThanOrEqual(140);
  });

  it("cuts at a word rather than through one", () => {
    expect(toExcerpt(doc("The quick brown fox jumps over"), 20)).toBe(
      "The quick brown fox…",
    );
  });

  it("cuts through a word only when no space is near enough", () => {
    expect(toExcerpt(doc("Supercalifragilistic expialidocious"), 12)).toBe(
      "Supercalifr…",
    );
  });

  it("keeps spoilers covered", () => {
    const spoiled: RichTextDoc = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "The ending: " },
            {
              type: "text",
              text: "everyone dies",
              marks: [{ type: "spoiler" }],
            },
          ],
        },
      ],
    };
    expect(toExcerpt(spoiled, 140, { hideSpoilers: true })).toBe(
      "The ending: [spoiler]",
    );
  });
});
