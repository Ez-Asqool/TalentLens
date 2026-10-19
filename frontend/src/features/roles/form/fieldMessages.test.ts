import { describe, expect, it } from "vitest";
import { newCriterionKey } from "./formValues";
import { ENGLISH_ONLY_MESSAGE, fieldErrorMessages, messageFor } from "./fieldMessages";
import { validValues } from "@/test/roleFormValues";

const values = validValues({
  title: "B",
  description: "x".repeat(5214),
  requiredSkills: ["Go", "go"],
  preferredSkills: ["Kubernetes", "Python"],
  customCriteria: [
    { key: newCriterionKey(), name: "Production ownership", description: "Owns it." },
    { key: newCriterionKey(), name: "Production ownership", description: "" },
  ],
});

// Every rule code of the backend's "fields" list maps to the Copy table text (Stage B note 5).
describe("messageFor", () => {
  it.each([
    ["title", "required", "Title must be at least 2 characters."],
    ["title", "too_short", "Title must be at least 2 characters."],
    ["title", "invalid", "Title must be at least 2 characters."],
    ["title", "too_long", "Title must be 250 characters or fewer. It’s now 1."],
    ["title", "english_only", ENGLISH_ONLY_MESSAGE],
    ["description", "too_short", "Description must be at least 20 characters. It’s now 5,214."],
    ["description", "too_long", "Description must be 5,000 characters or fewer. It’s now 5,214."],
    ["required_skills", "too_few", "Add at least 1 required skill."],
    ["required_skills", "too_many", "You can add up to 20 required skills."],
    ["preferred_skills", "too_many", "You can add up to 20 preferred skills."],
    ["required_skills.1", "duplicate", "“go” is already in this list."],
    [
      "preferred_skills.1",
      "in_both_lists",
      "“Python” is already in Required skills. A skill can be in only one list.",
    ],
    ["required_skills.0", "too_long", "Each skill must be 150 characters or fewer. This one is 2."],
    ["required_skills.0", "required", "Add at least 1 required skill."],
    ["minimum_years", "out_of_range", "Enter a whole number from 0 to 60."],
    ["minimum_years", "invalid", "Enter a whole number from 0 to 60."],
    ["max_applications", "out_of_range", "Enter a whole number from 1 to 100."],
    ["max_applications", "required", "Enter a whole number from 1 to 100."],
    ["custom_criteria", "too_many", "You’ve added the maximum of 10 criteria."],
    ["custom_criteria.1.name", "required", "Enter a name for this criterion."],
    [
      "custom_criteria.1.name",
      "duplicate",
      "Another criterion is already named “Production ownership”. Names must be unique.",
    ],
    ["custom_criteria.0.name", "too_long", "Name must be 150 characters or fewer. It’s now 20."],
    ["custom_criteria.1.description", "required", "Add a description for this criterion."],
    ["custom_criteria.0.description", "too_long", "Description must be 550 characters or fewer. It’s now 8."],
    ["custom_criteria.0.description", "english_only", ENGLISH_ONLY_MESSAGE],
  ])("%s / %s", (field, rule, expected) => {
    expect(messageFor({ field, rule }, values)).toBe(expected);
  });

  it("returns nothing for a field the form does not have", () => {
    expect(messageFor({ field: "edit_revision", rule: "invalid" }, values)).toBeNull();
    expect(messageFor({ field: "custom_criteria.7.name", rule: "required" }, values)).toBeNull();
  });
});

describe("fieldErrorMessages", () => {
  it("shows one message per field, English first, and skill items under their list", () => {
    const messages = fieldErrorMessages(
      [
        { field: "title", rule: "too_short" },
        { field: "title", rule: "english_only" },
        { field: "required_skills.1", rule: "duplicate" },
        { field: "unknown", rule: "required" },
      ],
      values,
    );

    expect(messages).toEqual({
      title: ENGLISH_ONLY_MESSAGE,
      required_skills: "“go” is already in this list.",
    });
  });
});
