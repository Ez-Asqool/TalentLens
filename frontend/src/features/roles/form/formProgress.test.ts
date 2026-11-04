import { describe, expect, it } from "vitest";
import { MAX_APPLICATIONS_LIMIT, MAX_EXPERIENCE_YEARS } from "@/lib/constants";
import {
  doneSections,
  missingRequiredFields,
  readinessOf,
  sectionOfSlot,
  sectionsDoneText,
  stepAvailability,
  steppedValue,
  summaryRows,
} from "./formProgress";
import { emptyFormValues, type RoleFormValues } from "./formValues";

function values(overrides: Partial<RoleFormValues> = {}): RoleFormValues {
  return { ...emptyFormValues(), ...overrides };
}

const COMPLETE = values({
  title: "Data Engineer",
  description: "Build the pipelines that feed our analytics.",
  requiredSkills: ["SQL"],
});

describe("sections done (S2-B22)", () => {
  it("counts no section on a new form, whose maximum is only prefilled", () => {
    expect(doneSections({ values: values(), errorSlots: [], isChanged: false })).toEqual({
      basics: false,
      criteria: false,
      applications: false,
    });
  });

  it("marks each section done when its required fields are filled and it has no error", () => {
    expect(doneSections({ values: COMPLETE, errorSlots: [], isChanged: true })).toEqual({
      basics: true,
      criteria: true,
      applications: true,
    });
  });

  it("counts Applications only once the form has changed", () => {
    expect(doneSections({ values: COMPLETE, errorSlots: [], isChanged: false }).applications).toBe(false);
  });

  it("keeps a filled section with an error, shown or not yet shown, not done", () => {
    const done = doneSections({
      values: COMPLETE,
      errorSlots: ["description", "custom_criteria.0.name", "max_applications"],
      isChanged: true,
    });
    expect(done).toEqual({ basics: false, criteria: false, applications: false });
  });

  it("puts every slot in its section", () => {
    expect(["title", "description"].map(sectionOfSlot)).toEqual(["basics", "basics"]);
    expect(["required_skills", "preferred_skills", "minimum_years", "custom_criteria.2.description"].map(sectionOfSlot)).toEqual([
      "criteria",
      "criteria",
      "criteria",
      "criteria",
    ]);
    expect(sectionOfSlot("max_applications")).toBe("applications");
  });

  it("says how many sections are done", () => {
    expect(sectionsDoneText(0)).toBe("0 of 3 sections done");
  });
});

describe("readiness line (S2-B22, S2-AC35)", () => {
  const create = { isCreate: true, isConflict: false, isChanged: true };

  it("lists the empty required fields in order", () => {
    expect(readinessOf({ ...create, values: values(), isChanged: false })).toEqual({
      kind: "missing",
      lead: "3 things left: ",
      rest: "Title, Description, Required skills",
    });
    expect(missingRequiredFields(values({ maxApplications: " " }))).toEqual([
      "Title",
      "Description",
      "Required skills",
      "Maximum applications",
    ]);
  });

  it("says 1 thing for one", () => {
    const readiness = readinessOf({ ...create, values: { ...COMPLETE, requiredSkills: [] } });
    expect(readiness.lead + readiness.rest).toBe("1 thing left: Required skills");
  });

  it("counts filled fields, not valid ones", () => {
    expect(readinessOf({ ...create, values: { ...COMPLETE, title: "B" } }).lead).toBe("Ready to create");
  });

  it("says Ready to save in Edit after a change, and No changes yet before", () => {
    const edit = { isCreate: false, isConflict: false };
    expect(readinessOf({ ...edit, values: COMPLETE, isChanged: true }).lead).toBe("Ready to save");
    expect(readinessOf({ ...edit, values: COMPLETE, isChanged: false }).lead).toBe("No changes yet");
  });

  it("puts the conflict first", () => {
    const readiness = readinessOf({ isCreate: false, isConflict: true, isChanged: false, values: values() });
    expect(readiness.lead + readiness.rest).toBe("This role changed since you opened it. Reload to continue.");
  });
});

describe("summary rows", () => {
  it("shows Not set yet and No minimum on a new form", () => {
    expect(summaryRows(values({ maxApplications: "" })).map((row) => [row.label, row.value, row.isSet])).toEqual([
      ["Required skills", "Not set yet", false],
      ["Preferred skills", "Not set yet", false],
      ["Minimum experience", "No minimum", false],
      ["Custom criteria", "Not set yet", false],
      ["Maximum applications", "Not set yet", false],
    ]);
  });

  it("previews three required skills and three criterion names, then +N more", () => {
    const rows = summaryRows(
      values({
        requiredSkills: ["Go", "SQL", "Kafka", "Docker"],
        customCriteria: ["A", "B", "", "C", "D"].map((name, index) => ({ key: `k${index}`, name, description: "" })),
      }),
    );
    expect(rows[0]).toMatchObject({ value: "4", chips: ["Go", "SQL", "Kafka"], moreText: "+1 more" });
    expect(rows[3]).toMatchObject({ value: "5", names: "A · B · C · +1 more" });
  });

  it("shows years as {n}+ years, and — for a value that is not valid", () => {
    expect(summaryRows(values({ minimumYears: "5" }))[2].value).toBe("5+ years");
    expect(summaryRows(values({ minimumYears: String(MAX_EXPERIENCE_YEARS + 1) }))[2].value).toBe("—");
    expect(summaryRows(values({ minimumYears: "five" }))[2].value).toBe("—");
  });
});

describe("number steppers", () => {
  const years = { min: 0, max: MAX_EXPERIENCE_YEARS, canBeEmpty: true };
  const maximum = { min: 1, max: MAX_APPLICATIONS_LIMIT, canBeEmpty: false };

  it("starts an empty field at the minimum, and empties years one step below 0", () => {
    expect(steppedValue({ ...years, text: "", delta: 1 })).toBe("0");
    expect(steppedValue({ ...years, text: "0", delta: -1 })).toBe("");
    expect(steppedValue({ ...years, text: "", delta: -1 })).toBe("");
  });

  it("stays within the limits", () => {
    expect(steppedValue({ ...years, text: String(MAX_EXPERIENCE_YEARS), delta: 1 })).toBe(String(MAX_EXPERIENCE_YEARS));
    expect(steppedValue({ ...maximum, text: "1", delta: -1 })).toBe("1");
    expect(steppedValue({ ...maximum, text: String(MAX_APPLICATIONS_LIMIT + 50), delta: -1 })).toBe(
      String(MAX_APPLICATIONS_LIMIT),
    );
  });

  it("counts text that is not a number as 0", () => {
    expect(steppedValue({ ...maximum, text: "many", delta: 1 })).toBe("1");
  });

  it("makes a button unavailable at its limit", () => {
    expect(stepAvailability("", 0, MAX_EXPERIENCE_YEARS, true)).toEqual({ canDecrease: false, canIncrease: true });
    expect(stepAvailability("0", 0, MAX_EXPERIENCE_YEARS, true)).toEqual({ canDecrease: true, canIncrease: true });
    expect(stepAvailability("1", 1, MAX_APPLICATIONS_LIMIT, false).canDecrease).toBe(false);
    expect(stepAvailability(String(MAX_APPLICATIONS_LIMIT), 1, MAX_APPLICATIONS_LIMIT, false).canIncrease).toBe(false);
  });
});
