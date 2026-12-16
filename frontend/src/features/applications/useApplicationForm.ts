"use client";

import { useRef, useState } from "react";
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
  summaryText,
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
  // One request at a time, from the first Submit until the answer (S3-E15, CR-11). `isBusy` draws
  // the busy form, but two Submits in one render both read it as false; the ref is set at once.
  const isSendingRef = useRef(false);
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

  // The error summary is not an alert: it takes focus, and the polite live region says it once
  // (the Role form pattern, S2-B23).
  const showSummary = (fieldCount: number) => {
    setSummaryFocusRequest((current) => current + 1);
    announce(summaryText(fieldCount));
  };

  // `honeypot` is the hidden honeypot checkbox as a string: "" for every person (S3-B2, D-92).
  const submit = (honeypot: string) => {
    if (isSendingRef.current) return;
    setIsSubmitted(true);
    setBanner(null);
    const clientErrorCount = [ruleOfName, ruleOfEmail, cvProblem, ruleOfConsent].filter(Boolean).length;
    if (clientErrorCount > 0 || !cv.file) {
      showSummary(clientErrorCount);
      return;
    }
    const file = cv.file;
    isSendingRef.current = true;
    setIsBusy(true);
    submitApplication(token, {
      name,
      email,
      cv: file,
      honeypot,
    }).then(
      // The page shows the outcome; the form is not sent again.
      () => onOutcome("success"),
      (error: unknown) => {
        isSendingRef.current = false;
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
        // The fields passed the browser checks, so only the server's rules are in error.
        setServerRules(failure.rules);
        showSummary(Object.keys(failure.rules).length);
        return;
      case "cv":
        setCv({ file, problem: failure.problem });
        showSummary(1);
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
