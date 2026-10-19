import { describe, expect, it } from "vitest";
import {
  CUSTOM_CRITERION_NAME_MAX_LENGTH,
  MAX_APPLICATIONS_LIMIT,
  MAX_CUSTOM_CRITERIA,
  MAX_EXPERIENCE_YEARS,
  MAX_SKILLS_PER_LIST,
  ROLE_DESCRIPTION_MAX_LENGTH,
  ROLE_DESCRIPTION_MIN_LENGTH,
  ROLE_TITLE_MAX_LENGTH,
  ROLE_TITLE_MIN_LENGTH,
  SKILL_MAX_LENGTH,
} from "@/lib/constants";
import { validValues } from "@/test/roleFormValues";
import { newCriterionKey, type RoleFormValues } from "./formValues";
import { validateRoleForm, validateSkillEntry } from "./validation";

const ARABIC = "مهندس";

function criterion(name: string, description: string) {
  return { key: newCriterionKey(), name, description };
}

function rules(overrides: Partial<RoleFormValues>): string[] {
  return validateRoleForm(validValues(overrides)).map(({ field, rule }) => `${field}:${rule}`);
}

// The same cases as backend/tests/roles/test_validation.py, so both sides agree.
describe("validateRoleForm (Spec 2 validation table)", () => {
  it("accepts a valid form", () => {
    expect(validateRoleForm(validValues())).toEqual([]);
  });

  it("checks title lengths after trimming (S2-E1)", () => {
    expect(rules({ title: "   " })).toEqual(["title:required"]);
    expect(rules({ title: ` ${"a".repeat(ROLE_TITLE_MIN_LENGTH - 1)} ` })).toEqual(["title:too_short"]);
    expect(rules({ title: "a".repeat(ROLE_TITLE_MAX_LENGTH + 1) })).toEqual(["title:too_long"]);
    expect(rules({ title: "a".repeat(ROLE_TITLE_MAX_LENGTH) })).toEqual([]);
  });

  it("checks description lengths (S2-E17)", () => {
    expect(rules({ description: "a".repeat(ROLE_DESCRIPTION_MIN_LENGTH - 1) })).toEqual([
      "description:too_short",
    ]);
    expect(rules({ description: "a".repeat(ROLE_DESCRIPTION_MAX_LENGTH + 1) })).toEqual([
      "description:too_long",
    ]);
  });

  it("needs at least one required skill (S2-AC2)", () => {
    expect(rules({ requiredSkills: [] })).toEqual(["required_skills:too_few"]);
  });

  it("limits each skill list", () => {
    const tooMany = Array.from({ length: MAX_SKILLS_PER_LIST + 1 }, (_, index) => `Skill ${index}`);
    expect(rules({ requiredSkills: tooMany })).toEqual(["required_skills:too_many"]);
    expect(rules({ requiredSkills: ["a".repeat(SKILL_MAX_LENGTH + 1)] })).toEqual([
      "required_skills.0:too_long",
    ]);
  });

  it("rejects duplicates case-insensitively and a skill in both lists (S2-AC20, S2-E2, S2-E3)", () => {
    expect(rules({ requiredSkills: ["Python", " python "] })).toEqual(["required_skills.1:duplicate"]);
    expect(rules({ requiredSkills: ["Python"], preferredSkills: ["PYTHON"] })).toEqual([
      "preferred_skills.0:in_both_lists",
    ]);
  });

  it("checks the number fields (S2-AC14)", () => {
    expect(rules({ minimumYears: "" })).toEqual([]);
    expect(rules({ minimumYears: String(MAX_EXPERIENCE_YEARS + 1) })).toEqual(["minimum_years:out_of_range"]);
    expect(rules({ minimumYears: "2.5" })).toEqual(["minimum_years:invalid"]);
    expect(rules({ maxApplications: "0" })).toEqual(["max_applications:out_of_range"]);
    expect(rules({ maxApplications: String(MAX_APPLICATIONS_LIMIT + 1) })).toEqual([
      "max_applications:out_of_range",
    ]);
    expect(rules({ maxApplications: "" })).toEqual(["max_applications:required"]);
    expect(rules({ maxApplications: "-3" })).toEqual(["max_applications:invalid"]);
    expect(rules({ maxApplications: String(MAX_APPLICATIONS_LIMIT) })).toEqual([]);
  });

  it("checks custom criteria (S2-AC21, S2-E18)", () => {
    const many = Array.from({ length: MAX_CUSTOM_CRITERIA + 1 }, (_, index) =>
      criterion(`Criterion ${index}`, "Text."),
    );
    expect(rules({ customCriteria: many })).toEqual(["custom_criteria:too_many"]);
    expect(rules({ customCriteria: [criterion("Ownership", "")] })).toEqual([
      "custom_criteria.0.description:required",
    ]);
    expect(rules({ customCriteria: [criterion("a".repeat(CUSTOM_CRITERION_NAME_MAX_LENGTH + 1), "x")] })).toEqual([
      "custom_criteria.0.name:too_long",
    ]);
    expect(
      rules({ customCriteria: [criterion("Ownership", "First."), criterion("OWNERSHIP ", "Second.")] }),
    ).toEqual(["custom_criteria.1.name:duplicate"]);
  });

  it("rejects non-Latin letters in every text field (S2-AC25, S2-E22)", () => {
    expect(rules({ title: `Engineer ${ARABIC}` })).toEqual(["title:english_only"]);
    expect(rules({ description: `An English description with ${ARABIC}.` })).toEqual([
      "description:english_only",
    ]);
    expect(rules({ requiredSkills: [ARABIC] })).toEqual(["required_skills.0:english_only"]);
    expect(rules({ preferredSkills: ["Инженер"] })).toEqual(["preferred_skills.0:english_only"]);
    expect(rules({ customCriteria: [criterion("软件", "English.")] })).toEqual([
      "custom_criteria.0.name:english_only",
    ]);
  });

  it("accepts symbols and accented Latin (S2-AC26, S2-E23)", () => {
    expect(
      rules({
        title: "C# / .NET (5+ years)",
        description: "Développeur senior pour notre équipe à Paris.",
        requiredSkills: ["C# / .NET (5+ years)", "C++"],
      }),
    ).toEqual([]);
  });
});

describe("validateSkillEntry (skill chip entry)", () => {
  it("returns the first broken rule in the design's order", () => {
    expect(validateSkillEntry(ARABIC, [], [])).toBe("english_only");
    expect(validateSkillEntry("a".repeat(SKILL_MAX_LENGTH + 1), [], [])).toBe("too_long");
    expect(validateSkillEntry("go", ["Go"], [])).toBe("duplicate");
    expect(validateSkillEntry("Kubernetes", [], ["kubernetes"])).toBe("in_both_lists");
    const fullList = Array.from({ length: MAX_SKILLS_PER_LIST }, (_, index) => `Skill ${index}`);
    expect(validateSkillEntry("Rust", fullList, [])).toBe("too_many");
    expect(validateSkillEntry("Rust", ["Go"], ["Python"])).toBeNull();
  });
});
