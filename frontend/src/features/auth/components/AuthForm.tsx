"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { CircleAlert, Clock, Info, RefreshCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/Button";
import { FormField } from "@/components/FormField";
import { EMAIL_MAX_LENGTH } from "@/lib/constants";
import { submitCredentials } from "../api";
import { authFailureFrom, type AuthFailure } from "../authErrors";
import {
  BANNER_MESSAGES,
  FIELD_MESSAGES,
  FULL_NAME_COPY,
  PASSWORD_RULES_COPY,
  SCREEN_COPY,
  passwordRulesSummary,
  type AuthMode,
} from "../copy";
import { checkPasswordRules } from "../passwordRules";
import { LOGIN_PATH } from "../redirects";
import { usePoliteAnnouncement } from "@/lib/usePoliteAnnouncement";
import {
  followingFullNameError,
  followingPasswordError,
  fullNameError,
  normalizeEmail,
  normalizeFullName,
  validateCredentials,
  type FieldErrors,
} from "../validation";
import { AuthBanner } from "./AuthBanner";
import { PasswordChecklist } from "./PasswordChecklist";
import styles from "./AuthForm.module.css";

type BannerFailure = Exclude<AuthFailure, { kind: "field" } | { kind: "weakPassword" }>;

type AuthFormProps = {
  mode: AuthMode;
  showExpiredNotice: boolean;
};

// The log in or sign up form. On success it stays busy: the screen moves on as soon as Supabase
// reports the new session (AuthScreen), so a second request cannot start (S1-E6).
export function AuthForm({ mode, showExpiredNotice }: AuthFormProps) {
  const copy = SCREEN_COPY[mode];
  const isSignup = mode === "signup";
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  // Sign up only: a submit failed on the password, by our check or by Supabase's (S1-B13).
  // From then on the password error follows the value (S1-B15).
  const [hasFailedPasswordSubmit, setHasFailedPasswordSubmit] = useState(false);
  const [failure, setFailure] = useState<BannerFailure | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [rulesAnnouncement, announce] = usePoliteAnnouncement();
  const isSubmittingRef = useRef(false);
  const fullNameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const passwordId = `${mode}-password`;
  const descriptionId = `${passwordId}-description`;
  const checklistId = `${passwordId}-rules`;
  const ruleResults = checkPasswordRules(password);
  const showsChecklist = isSignup && (password !== "" || hasFailedPasswordSubmit);

  // The name is checked on blur and on submit, never while typing (S1-B16).
  function checkFullName() {
    setFieldErrors((errors) => ({ ...errors, fullName: fullNameError(normalizeFullName(fullName)) }));
  }

  function changeFullName(nextFullName: string) {
    setFullName(nextFullName);
    setFieldErrors((errors) => ({
      ...errors,
      fullName: followingFullNameError(nextFullName, errors.fullName),
    }));
  }

  function changePassword(nextPassword: string) {
    setPassword(nextPassword);
    if (!hasFailedPasswordSubmit) return;
    setFieldErrors((errors) => ({
      ...errors,
      password: followingPasswordError(nextPassword, errors.password),
    }));
  }

  // Sign up only, on blur and on submit, never on every keystroke (S1-B14).
  function announceRules() {
    if (isSignup) announce(passwordRulesSummary(checkPasswordRules(password)));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // A ref, not state: a double click arrives before React re-renders the disabled button.
    if (isSubmittingRef.current) return;

    const normalizedFullName = isSignup ? normalizeFullName(fullName) : "";
    const normalizedEmail = normalizeEmail(email);
    const errors: FieldErrors = {
      fullName: isSignup ? fullNameError(normalizedFullName) : undefined,
      ...validateCredentials(mode, normalizedEmail, password),
    };
    setFieldErrors(errors);
    setFailure(null);
    announceRules();
    // Nothing is sent to Supabase while a field is invalid (S1-B11, S1-B16, S1-AC18, S1-AC22,
    // S1-AC26).
    if (errors.fullName || errors.email || errors.password) {
      if (isSignup && errors.password) setHasFailedPasswordSubmit(true);
      firstInvalidField(errors).current?.focus();
      return;
    }

    isSubmittingRef.current = true;
    setIsBusy(true);
    const error = await submitCredentials(mode, normalizedEmail, password, normalizedFullName);
    if (!error) return;

    isSubmittingRef.current = false;
    setIsBusy(false);
    showFailure(authFailureFrom(error));
  }

  function showFailure(result: AuthFailure) {
    // Supabase refused a password our check passed: the settings and the constants differ.
    // Keep the email, clear the password, and show the checklist in the error tone (S1-E20).
    if (result.kind === "weakPassword") {
      setPassword("");
      setHasFailedPasswordSubmit(true);
      setFieldErrors({ password: FIELD_MESSAGES.passwordRequirements });
      passwordRef.current?.focus();
      return;
    }
    if (result.kind === "field") {
      setFieldErrors({ [result.field]: result.message });
      (result.field === "email" ? emailRef : passwordRef).current?.focus();
      return;
    }
    // The form keeps its values, except the password after a network or unexpected error (S1-E7).
    if (result.kind === "unexpected") setPassword("");
    setFailure(result);
  }

  // In the order of the fields on the screen.
  function firstInvalidField(errors: FieldErrors) {
    if (errors.fullName) return fullNameRef;
    return errors.email ? emailRef : passwordRef;
  }

  // "Try again" after an unexpected error: the password was cleared, so it is entered again.
  function retry() {
    setFailure(null);
    passwordRef.current?.focus();
  }

  return (
    <>
      <FailureOrNoticeBanner
        failure={failure}
        showExpiredNotice={showExpiredNotice}
        onRetry={retry}
      />
      <form noValidate aria-busy={isBusy} onSubmit={handleSubmit} className={styles.form}>
        {isSignup && (
          <FormField
            id={`${mode}-full-name`}
            label={FULL_NAME_COPY.label}
            type="text"
            value={fullName}
            onChange={changeFullName}
            onBlur={checkFullName}
            autoComplete="name"
            placeholder={FULL_NAME_COPY.placeholder}
            error={fieldErrors.fullName}
            isReadOnly={isBusy}
            inputRef={fullNameRef}
          />
        )}
        <FormField
          id={`${mode}-email`}
          label="Email"
          type="email"
          value={email}
          onChange={setEmail}
          autoComplete="email"
          maxLength={EMAIL_MAX_LENGTH}
          error={fieldErrors.email}
          isReadOnly={isBusy}
          inputRef={emailRef}
        />
        <FormField
          id={passwordId}
          label="Password"
          type="password"
          value={password}
          onChange={changePassword}
          onBlur={announceRules}
          autoComplete={isSignup ? "new-password" : "current-password"}
          error={fieldErrors.password}
          descriptionIds={signupDescriptionIds(isSignup, descriptionId, showsChecklist, checklistId)}
          isReadOnly={isBusy}
          inputRef={passwordRef}
        >
          {/* Always there on Sign up, so the rules are known before typing (S1-B13, WCAG 3.3.2). */}
          {isSignup && (
            <span id={descriptionId} className="visually-hidden">
              {PASSWORD_RULES_COPY.description}
            </span>
          )}
          {showsChecklist && (
            <PasswordChecklist
              id={checklistId}
              results={ruleResults}
              showsFailures={hasFailedPasswordSubmit}
            />
          )}
        </FormField>
        <div className={styles.submit}>
          {/* Never disabled by the password rules, only while a request runs (S1-B11, S1-E6). */}
          <Button variant="primary" type="submit" isBusy={isBusy} isFullWidth>
            {copy.submitLabel}
          </Button>
        </div>
        {/* The spinner is decoration; this says what is happening, also with reduced motion. */}
        <p role="status" className="visually-hidden">
          {isBusy ? copy.busyLabel : ""}
        </p>
        {isSignup && (
          <p aria-live="polite" className="visually-hidden">
            {rulesAnnouncement}
          </p>
        )}
      </form>
    </>
  );
}

// The hidden description always, the checklist only while it is visible; Log in has neither.
function signupDescriptionIds(
  isSignup: boolean,
  descriptionId: string,
  showsChecklist: boolean,
  checklistId: string,
): string[] {
  if (!isSignup) return [];
  return showsChecklist ? [descriptionId, checklistId] : [descriptionId];
}

type FailureOrNoticeBannerProps = {
  failure: BannerFailure | null;
  showExpiredNotice: boolean;
  onRetry: () => void;
};

function FailureOrNoticeBanner({ failure, showExpiredNotice, onRetry }: FailureOrNoticeBannerProps) {
  if (!failure) {
    if (!showExpiredNotice) return null;
    return (
      <AuthBanner tone="notice" icon={Info}>
        {BANNER_MESSAGES.sessionExpired}
      </AuthBanner>
    );
  }

  switch (failure.kind) {
    case "invalidCredentials":
      return (
        <AuthBanner tone="error" icon={CircleAlert}>
          {BANNER_MESSAGES.invalidCredentials}
        </AuthBanner>
      );
    case "emailExists":
      return (
        <AuthBanner tone="error" icon={CircleAlert}>
          An account with this email already exists. <Link href={LOGIN_PATH}>Log in</Link> instead.
        </AuthBanner>
      );
    case "rateLimited":
      return (
        <AuthBanner tone="error" icon={Clock}>
          {BANNER_MESSAGES.rateLimited}
        </AuthBanner>
      );
    case "unexpected":
      return (
        <AuthBanner
          tone="error"
          icon={TriangleAlert}
          action={
            <Button variant="secondary" icon={RefreshCw} onClick={onRetry}>
              {BANNER_MESSAGES.retryLabel}
            </Button>
          }
        >
          {BANNER_MESSAGES.unexpected}
        </AuthBanner>
      );
  }
}
