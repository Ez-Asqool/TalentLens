"use client";

import { useMemo, useState } from "react";
import type { FieldRuleError } from "@/lib/api/errors";
import {
  compareWithSaved,
  emptyFormValues,
  formValuesFromRole,
  newCriterionKey,
  type FormChanges,
  type RoleFormValues,
  type SkillListName,
} from "../../form/formValues";
import { fieldErrorMessages, messageSlot, skillItemMessage, slotsInPageOrder } from "../../form/fieldMessages";
import { validateRoleForm, validateSkillEntry } from "../../form/validation";
import type { RoleDetail } from "../../types";

type TextField = "title" | "description" | "minimumYears" | "maxApplications";

const SLOT_BY_FIELD: Record<TextField, string> = {
  title: "title",
  description: "description",
  minimumYears: "minimum_years",
  maxApplications: "max_applications",
};

const SLOT_BY_LIST: Record<SkillListName, string> = {
  requiredSkills: "required_skills",
  preferredSkills: "preferred_skills",
};

export type RoleFormState = {
  values: RoleFormValues;
  changes: FormChanges;
  // Messages by slot: the form's own check after the first submit, and the backend's
  // fields until the field changes (Stage B note 5).
  messages: Record<string, string>;
  // Slots with a message, in page order (error summary, section error dots).
  errorSlots: string[];
  // Slots whose value breaks a rule, shown or not yet: a section with one is not done (S2-B22).
  invalidSlots: string[];
  // A submit happened since the form was loaded: the error summary may show (S2-B23).
  isSubmitted: boolean;
  // The field lost focus: its own errors show from now on (S2-B23).
  markTouched: (slot: string) => void;
  entryErrors: Partial<Record<SkillListName, string>>;
  setTextField: (field: TextField, value: string) => void;
  addSkill: (list: SkillListName, skill: string) => boolean;
  removeSkill: (list: SkillListName, position: number) => string;
  clearEntryError: (list: SkillListName) => void;
  addCriterion: () => void;
  removeCriterion: (position: number) => void;
  changeCriterion: (position: number, part: "name" | "description", value: string) => void;
  // A submit: returns the slots that need changes (empty when the form may be sent).
  checkBeforeSend: () => string[];
  showServerErrors: (fields: FieldRuleError[]) => string[];
  resetTo: (role: RoleDetail) => void;
};

export function useRoleFormState(savedRole: RoleDetail | null): RoleFormState {
  const [values, setValues] = useState(() => (savedRole ? formValuesFromRole(savedRole) : emptyFormValues()));
  const [savedValues, setSavedValues] = useState(() =>
    savedRole ? formValuesFromRole(savedRole) : emptyFormValues(),
  );
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [serverIssues, setServerIssues] = useState<FieldRuleError[]>([]);
  const [entryErrors, setEntryErrors] = useState<Partial<Record<SkillListName, string>>>({});
  const [touchedSlots, setTouchedSlots] = useState<ReadonlySet<string>>(() => new Set());

  const changes = useMemo(() => compareWithSaved(values, savedValues), [values, savedValues]);
  const ownIssues = useMemo(() => validateRoleForm(values), [values]);
  const messages = useMemo(() => {
    // Before the first submit, a field shows its own errors only once it lost focus (S2-B23).
    const shownOwn = isSubmitted ? ownIssues : ownIssues.filter((issue) => touchedSlots.has(messageSlot(issue.field)));
    return fieldErrorMessages([...shownOwn, ...serverIssues], values);
  }, [isSubmitted, ownIssues, serverIssues, touchedSlots, values]);
  const ownMessages = useMemo(() => fieldErrorMessages(ownIssues, values), [ownIssues, values]);
  const pageOrder = slotsInPageOrder(values);
  const errorSlots = pageOrder.filter((slot) => messages[slot]);
  const invalidSlots = pageOrder.filter((slot) => messages[slot] || ownMessages[slot]);

  function markTouched(slot: string) {
    setTouchedSlots((current) => (current.has(slot) ? current : new Set(current).add(slot)));
  }

  function forgetServerIssues(matches: (slot: string) => boolean) {
    setServerIssues((issues) => issues.filter((issue) => !matches(messageSlot(issue.field))));
  }

  function setTextField(field: TextField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    forgetServerIssues((slot) => slot === SLOT_BY_FIELD[field]);
  }

  function addSkill(list: SkillListName, skill: string): boolean {
    const otherList: SkillListName = list === "requiredSkills" ? "preferredSkills" : "requiredSkills";
    const rule = validateSkillEntry(skill, values[list], values[otherList]);
    if (rule) {
      setEntryErrors((current) => ({ ...current, [list]: skillItemMessage(list, rule, skill) }));
      return false;
    }
    setValues((current) => ({ ...current, [list]: [...current[list], skill] }));
    setEntryErrors((current) => ({ ...current, [list]: undefined }));
    forgetServerIssues((slot) => slot === SLOT_BY_LIST[list]);
    return true;
  }

  function removeSkill(list: SkillListName, position: number): string {
    const removed = values[list][position];
    setValues((current) => ({ ...current, [list]: current[list].filter((_, index) => index !== position) }));
    setEntryErrors((current) => ({ ...current, [list]: undefined }));
    forgetServerIssues((slot) => slot === SLOT_BY_LIST[list]);
    return removed;
  }

  function clearEntryError(list: SkillListName) {
    setEntryErrors((current) => (current[list] ? { ...current, [list]: undefined } : current));
  }

  function addCriterion() {
    setValues((current) => ({
      ...current,
      customCriteria: [...current.customCriteria, { key: newCriterionKey(), name: "", description: "" }],
    }));
  }

  // Positions shift after a removal, so every server message of the criteria is dropped.
  function removeCriterion(position: number) {
    setValues((current) => ({
      ...current,
      customCriteria: current.customCriteria.filter((_, index) => index !== position),
    }));
    forgetServerIssues((slot) => slot.startsWith("custom_criteria"));
    // The same positions now hold other criteria, which the user has not left yet.
    setTouchedSlots((current) => new Set([...current].filter((slot) => !slot.startsWith("custom_criteria."))));
  }

  function changeCriterion(position: number, part: "name" | "description", value: string) {
    setValues((current) => ({
      ...current,
      customCriteria: current.customCriteria.map((criterion, index) =>
        index === position ? { ...criterion, [part]: value } : criterion,
      ),
    }));
    forgetServerIssues((slot) => slot === `custom_criteria.${position}.${part}`);
  }

  function checkBeforeSend(): string[] {
    setIsSubmitted(true);
    setServerIssues([]);
    const ownMessages = fieldErrorMessages(validateRoleForm(values), values);
    return slotsInPageOrder(values).filter((slot) => ownMessages[slot]);
  }

  function showServerErrors(fields: FieldRuleError[]): string[] {
    setServerIssues(fields);
    const serverMessages = fieldErrorMessages(fields, values);
    return slotsInPageOrder(values).filter((slot) => serverMessages[slot]);
  }

  function resetTo(role: RoleDetail) {
    setValues(formValuesFromRole(role));
    setSavedValues(formValuesFromRole(role));
    setIsSubmitted(false);
    setServerIssues([]);
    setEntryErrors({});
    setTouchedSlots(new Set());
  }

  return {
    values,
    changes,
    messages,
    errorSlots,
    invalidSlots,
    isSubmitted,
    markTouched,
    entryErrors,
    setTextField,
    addSkill,
    removeSkill,
    clearEntryError,
    addCriterion,
    removeCriterion,
    changeCriterion,
    checkBeforeSend,
    showServerErrors,
    resetTo,
  };
}
