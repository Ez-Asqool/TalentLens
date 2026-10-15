"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { CircleAlert, Clock, Info, RefreshCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/Button";
import { FormField } from "@/components/FormField";
import { EMAIL_MAX_LENGTH } from "@/lib/constants";
import { submitCredentials } from "../api";
import { authFailureFrom, type AuthFailure } from "../authErrors";
import { BANNER_MESSAGES, FIELD_MESSAGES, SCREEN_COPY, type AuthMode } from "../copy";
import { LOGIN_PATH } from "../redirects";
import { normalizeEmail, validateCredentials, type FieldErrors } from "../validation";
import { AuthBanner } from "./AuthBanner";
import styles from "./AuthForm.module.css";

type BannerFailure = Exclude<AuthFailure, { kind: "field" }>;

type AuthFormProps = {
  mode: AuthMode;
  showExpiredNotice: boolean;
};

// The log in or sign up form. On success it stays busy: the screen moves on as soon as Supabase
// reports the new session (AuthScreen), so a second request cannot start (S1-E6).
export function AuthForm({ mode, showExpiredNotice }: AuthFormProps) {
  const copy = SCREEN_COPY[mode];
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<BannerFailure | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const isSubmittingRef = useRef(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // A ref, not state: a double click arrives before React re-renders the disabled button.
    if (isSubmittingRef.current) return;

    const normalizedEmail = normalizeEmail(email);
    const errors = validateCredentials(mode, normalizedEmail, password);
    setFieldErrors(errors);
    setFailure(null);
    if (errors.email || errors.password) {
      (errors.email ? emailRef : passwordRef).current?.focus();
      return;
    }

    isSubmittingRef.current = true;
    setIsBusy(true);
    const error = await submitCredentials(mode, normalizedEmail, password);
    if (!error) return;

    isSubmittingRef.current = false;
    setIsBusy(false);
    showFailure(authFailureFrom(error));
  }

  function showFailure(result: AuthFailure) {
    if (result.kind === "field") {
      setFieldErrors({ [result.field]: result.message });
      (result.field === "email" ? emailRef : passwordRef).current?.focus();
      return;
    }
    // The form keeps its values, except the password after a network or unexpected error (S1-E7).
    if (result.kind === "unexpected") setPassword("");
    setFailure(result);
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
          id={`${mode}-password`}
          label="Password"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          error={fieldErrors.password}
          helper={mode === "signup" ? FIELD_MESSAGES.passwordHelper : undefined}
          isReadOnly={isBusy}
          inputRef={passwordRef}
        />
        <div className={styles.submit}>
          <Button variant="primary" type="submit" isBusy={isBusy} isFullWidth>
            {copy.submitLabel}
          </Button>
        </div>
        {/* The spinner is decoration; this says what is happening, also with reduced motion. */}
        <p role="status" className="visually-hidden">
          {isBusy ? copy.busyLabel : ""}
        </p>
      </form>
    </>
  );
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
