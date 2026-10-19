import { describe, expect, it } from "vitest";
import { compareWithSaved, newCriterionKey, parseWholeNumber, roleContentFromValues } from "./formValues";
import { validValues } from "@/test/roleFormValues";

describe("compareWithSaved (S2-B4, the version note and Save in Edit)", () => {
  const saved = validValues({ requiredSkills: ["Python", "SQL", "Go"] });

  it("finds no change for the same values, trimmed values, or reordered skills (S2-AC6, S2-AC7)", () => {
    const same = compareWithSaved(validValues({ requiredSkills: ["Python", "SQL", "Go"] }), saved);
    const reordered = compareWithSaved(
      validValues({ requiredSkills: [" Go ", "Python", "SQL"], title: " Senior Backend Engineer " }),
      saved,
    );

    expect(same.anyChanged).toBe(false);
    expect(reordered.anyChanged).toBe(false);
  });

  it("counts a description or criteria change as a version change (S2-AC4, S2-E5)", () => {
    expect(compareWithSaved({ ...saved, description: "Another description, long enough." }, saved))
      .toEqual({ criteriaChanged: true, basicsChanged: false, anyChanged: true });
    expect(compareWithSaved({ ...saved, minimumYears: "" }, saved).criteriaChanged).toBe(true);
    expect(compareWithSaved({ ...saved, preferredSkills: [] }, saved).criteriaChanged).toBe(true);
    expect(compareWithSaved({ ...saved, requiredSkills: ["python", "SQL", "Go"] }, saved).criteriaChanged).toBe(true);
  });

  it("counts the order of custom criteria as a change", () => {
    const twoCriteria = {
      ...saved,
      customCriteria: [
        { key: newCriterionKey(), name: "A", description: "First." },
        { key: newCriterionKey(), name: "B", description: "Second." },
      ],
    };
    const reversed = { ...twoCriteria, customCriteria: [...twoCriteria.customCriteria].reverse() };

    expect(compareWithSaved(reversed, twoCriteria).criteriaChanged).toBe(true);
  });

  it("counts only the title or maximum as a change without a version (S2-AC5)", () => {
    expect(compareWithSaved({ ...saved, title: "Staff Engineer", maxApplications: "60" }, saved)).toEqual({
      criteriaChanged: false,
      basicsChanged: true,
      anyChanged: true,
    });
    expect(compareWithSaved({ ...saved, maxApplications: "050" }, saved).anyChanged).toBe(false);
  });
});

describe("roleContentFromValues", () => {
  it("trims every text and turns the numbers into numbers", () => {
    const content = roleContentFromValues(
      validValues({ title: "  Data Engineer ", requiredSkills: [" SQL "], minimumYears: "", maxApplications: " 7 " }),
    );

    expect(content.title).toBe("Data Engineer");
    expect(content.requiredSkills).toEqual(["SQL"]);
    expect(content.minimumYears).toBeNull();
    expect(content.maxApplications).toBe(7);
  });

  it("parses whole numbers only", () => {
    expect(parseWholeNumber(" 12 ")).toBe(12);
    expect(parseWholeNumber("")).toBeNull();
    expect(parseWholeNumber("1e2")).toBe("invalid");
  });
});
