import { describe, expect, it } from "vitest";
import { GAP_SUBJECT_MAX_LENGTH } from "@/lib/constants";
import { gapParts } from "./gapParts";

describe("gapParts (S7-B22, S7-AC26)", () => {
  it("splits the eval-v2 wording into a subject and the rest", () => {
    expect(gapParts("PostgreSQL: No production use")).toEqual({ subject: "PostgreSQL", detail: "No production use" });
  });

  it("splits at the first ': ' only", () => {
    expect(gapParts("Kubernetes: Used once: in a course")).toEqual({ subject: "Kubernetes", detail: "Used once: in a course" });
  });

  it("accepts a subject of exactly GAP_SUBJECT_MAX_LENGTH characters, and of one character", () => {
    const longest = "S".repeat(GAP_SUBJECT_MAX_LENGTH);
    expect(gapParts(`${longest}: detail`)).toEqual({ subject: longest, detail: "detail" });
    expect(gapParts("C: No systems work")).toEqual({ subject: "C", detail: "No systems work" });
  });

  it.each([
    ["a colon with no space after it", "Note:no colon space"],
    ["a subject one character too long", `${"S".repeat(GAP_SUBJECT_MAX_LENGTH + 1)}: detail`],
    ["a free-text eval-v1 gap", "No evidence of leading a team of more than three engineers."],
    ["nothing before the colon", ": No production use"],
    ["only spaces before the colon", "   : No production use"],
    ["nothing after the colon", "PostgreSQL: "],
    ["only spaces after the colon", "PostgreSQL:    "],
    ["an empty text", ""],
  ])("shows %s whole, with no subject", (_case, gap) => {
    expect(gapParts(gap)).toEqual({ subject: null, detail: gap });
  });

  it("trims the spaces around the subject and the rest", () => {
    expect(gapParts(" Go :  Little concurrency work ")).toEqual({ subject: "Go", detail: "Little concurrency work" });
  });
});
