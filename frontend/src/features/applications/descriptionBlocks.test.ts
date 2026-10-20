import { describe, expect, it } from "vitest";
import { descriptionBlocks } from "./descriptionBlocks";

describe("descriptionBlocks (S3-B11, D-50)", () => {
  it("starts a new paragraph at every blank line, also one with only spaces", () => {
    expect(descriptionBlocks("First.\n\nSecond.\n  \t\n\n\nThird.")).toEqual([
      [{ kind: "text", text: "First." }],
      [{ kind: "text", text: "Second." }],
      [{ kind: "text", text: "Third." }],
    ]);
  });

  it("keeps every other line break inside the text", () => {
    expect(descriptionBlocks("We work remotely.\nWe meet twice a year.")).toEqual([
      [{ kind: "text", text: "We work remotely.\nWe meet twice a year." }],
    ]);
  });

  it("turns consecutive '- ' and '• ' lines into one list, between text parts", () => {
    const text = "What you’ll do\n- Build services\n• Own a part\n- Improve tests\nAnd more.";

    expect(descriptionBlocks(text)).toEqual([
      [
        { kind: "text", text: "What you’ll do" },
        { kind: "list", items: ["Build services", "Own a part", "Improve tests"] },
        { kind: "text", text: "And more." },
      ],
    ]);
  });

  it("makes one list per run of bullet lines", () => {
    expect(descriptionBlocks("- a\n- b\n\n- c")).toEqual([
      [{ kind: "list", items: ["a", "b"] }],
      [{ kind: "list", items: ["c"] }],
    ]);
  });

  it("does not treat a line with leading spaces as a bullet (the line must start with the marker)", () => {
    expect(descriptionBlocks("  - x")).toEqual([[{ kind: "text", text: "  - x" }]]);
  });

  it.each(["-x", "* item", "1. First step", "## Heading", "**bold**", "[link](https://x.test)"])(
    "detects nothing else: %s stays plain text",
    (line) => {
      expect(descriptionBlocks(line)).toEqual([[{ kind: "text", text: line }]]);
    },
  );

  it("keeps tags and markdown as the literal characters", () => {
    expect(descriptionBlocks("<b>x</b> and **x**\n- <script>y</script>")).toEqual([
      [
        { kind: "text", text: "<b>x</b> and **x**" },
        { kind: "list", items: ["<script>y</script>"] },
      ],
    ]);
  });

  it("reads Windows line breaks and ignores empty text", () => {
    expect(descriptionBlocks("A\r\nB\r\n\r\nC")).toEqual([
      [{ kind: "text", text: "A\nB" }],
      [{ kind: "text", text: "C" }],
    ]);
    expect(descriptionBlocks("\n\n  \n")).toEqual([]);
  });
});
