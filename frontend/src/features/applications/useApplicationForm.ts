"use client";

import { useState } from "react";
import { usePoliteAnnouncement } from "@/lib/usePoliteAnnouncement";
import { submitApplication } from "./api";
import { checkChosenFiles } from "./fileChecks";
import {
  consentMessage,
  cvMessage,
  emailMessage,
  fileChosenAnnouncement,
  fileRemovedAnnouncement,
  nameMessage,
  submitFailure,
  type CvProblem,
  type ServerFieldRules,
} from "./messages";
import { consentRule, emailRule, nameRule } from "./validation";

export type Outcome = "success" | "closed";
// Brass "try again later" notice, or the unexpected-error notice with Try again.
export type Banner = "rateLimited" | "unexpected" | null;

export type FieldErrors = {
  name: string | null;
  email: string | null;
  cv: string | null;
  consent: string | null;
};

type CvState = {
  file: File | null;
  // A choose-time problem clears the file; a server problem keeps it, so the candidate sees
  // which file was refused (design assumption).
  problem: CvProblem | null;
};

const NO_CV: CvState = { file: null, problem: null };

// A server rule stops showing once the candidate changes that field.
function withoutRule(rules: ServerFieldRules, field: keyof ServerFieldRules): ServerFieldRules {
  const remaining = { ...rules };
  delete remaining[field];
  return remaining;
}

// The state and rules of the application form (Spec 3, S3-B4, S3-B5). Errors show after the first
// Submit and then follow every change (the Role form pattern). The CV's choose-time problems show
// at once.
export function useApplicationForm(token: string, onOutcome: (outcome: Outcome) => void) {
  const [name, setNameValue] = useState("");
  const [email, setEmailValue] = useState("");
  const [consent, setConsent] = useState(false);
  const [cv, setCv] = useState<CvState>(NO_CV);
  const [serverRules, setServerRules] = useState<ServerFieldRules>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [banner, setBanner] = useState<Banner>(null);
  // Raised to move focus to the error summary after a Submit that found errors.
  const [summaryFocusRequest, setSummaryFocusRequest] = useState(0);
  const [announcement, announce] = usePoliteAnnouncement();

  const ruleOfName = nameRule(name) ?? serverRules.name ?? null;
  const ruleOfEmail = emailRule(email) ?? serverRules.email ?? null;
  const ruleOfConsent = consentRule(consent) ?? serverRules.consent ?? null;
  const cvProblem: CvProblem | null = cv.problem ?? (cv.file ? null : { kind: "missing" });

  const errors: FieldErrors = isSubmitted
    ? {
        name: ruleOfName && nameMessage(ruleOfName),
        email: ruleOfEmail && emailMessage(ruleOfEmail),
        cv: cvProblem && cvMessage(cvProblem),
        consent: ruleOfConsent && consentMessage(ruleOfConsent),
      }
    : { name: null, email: null, cv: cv.problem && cvMessage(cv.problem), consent: null };
  const errorCount = isSubmitted ? Object.values(errors).filter(Boolean).length : 0;

  const setName = (value: string) => {
    setNameValue(value);
    setServerRules((rules) => withoutRule(rules, "name"));
  };

  const setEmail = (value: string) => {
    setEmailValue(value);
    setServerRules((rules) => withoutRule(rules, "email"));
  };

  const toggleConsent = () => {
    if (isBusy) return;
    setConsent((current) => !current);
    setServerRules((rules) => withoutRule(rules, "consent"));
  };

  const chooseFiles = (files: readonly File[]) => {
    const chosen = checkChosenFiles(files);
    if (chosen === null) return;
    if ("problem" in chosen) {
      setCv({ file: null, problem: chosen.problem });
      announce(cvMessage(chosen.problem));
      return;
    }
    setCv({ file: chosen.file, problem: null });
    setBanner(null);
    announce(fileChosenAnnouncement(chosen.file.name));
  };

  const removeFile = () => {
    if (cv.file) announce(fileRemovedAnnouncement(cv.file.name));
    setCv(NO_CV);
  };

  const requestSummaryFocus = () => setSummaryFocusRequest((current) => current + 1);

  // `honeypot` is the value of the hidden honeypot input: empty for every person (S3-B2).
  const submit = (honeypot: string) => {
    if (isBusy) return;
    setIsSubmitted(true);
    setBanner(null);
    const hasErrors = ruleOfName || ruleOfEmail || ruleOfConsent || cvProblem;
    if (hasErrors || !cv.file) {
      requestSummaryFocus();
      return;
    }
    const file = cv.file;
    setIsBusy(true);
    submitApplication(token, {
      name,
      email,
      cv: file,
      honeypot,
    }).then(
      () => onOutcome("success"),
      (error: unknown) => {
        setIsBusy(false);
        showFailure(error, file);
      },
    );
  };

  const showFailure = (error: unknown, file: File) => {
    const failure = submitFailure(error, file.name);
    switch (failure.kind) {
      case "closed":
        // The entered data is dropped with the form (S3-E2, design S03).
        onOutcome("closed");
        return;
      case "rateLimited":
        setBanner("rateLimited");
        return;
      case "fields":
        setServerRules(failure.rules);
        requestSummaryFocus();
        return;
      case "cv":
        setCv({ file, problem: failure.problem });
        requestSummaryFocus();
        return;
      case "unexpected":
        setBanner("unexpected");
    }
  };

  return {
    values: { name, email, consent, file: cv.file },
    errors,
    errorCount,
    hasCvProblem: cv.problem !== null,
    isBusy,
    banner,
    announcement,
    summaryFocusRequest,
    setName,
    setEmail,
    toggleConsent,
    chooseFiles,
    removeFile,
    submit,
  };
}

export type ApplicationFormState = ReturnType<typeof useApplicationForm>;
