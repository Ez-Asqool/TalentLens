"use client";

import { CircleAlert, Clock, LoaderCircle, RefreshCw } from "lucide-react";
import { useEffect, useId, useRef, type FormEvent, type Ref } from "react";
import { HONEYPOT_FIELD } from "../api";
import { COPY, summaryText } from "../messages";
import type { ApplicationFormState } from "../useApplicationForm";
import styles from "./ApplicationForm.module.css";
import { ConsentCheckbox } from "./ConsentCheckbox";
import { CvField } from "./CvField";
import { FieldMessage } from "./FieldMessage";

type ApplicationFormProps = {
  form: ApplicationFormState;
  formId: string;
  headingRef: Ref<HTMLHeadingElement>;
};

// The form card (design A02 to A05, E01 to E12): name, email, CV, consent, the hidden honeypot,
// and Submit. Desktop keeps the card in view while the description scrolls (S3-B12).
export function ApplicationForm({ form, formId, headingRef }: ApplicationFormProps) {
  const id = useId();
  const headingId = `${id}-heading`;
  const nameId = `${id}-name`;
  const emailId = `${id}-email`;
  const summaryRef = useRef<HTMLDivElement>(null);
  const honeypotRef = useRef<HTMLInputElement>(null);
  const { values, errors, isBusy } = form;

  useEffect(() => {
    if (form.summaryFocusRequest > 0) summaryRef.current?.focus();
  }, [form.summaryFocusRequest]);

  const submitWithHoneypot = () => form.submit(honeypotRef.current?.value ?? "");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    submitWithHoneypot();
  };

  return (
    <section id={formId} aria-labelledby={headingId} className={styles.card}>
      <span aria-live="polite" className="visually-hidden">
        {form.announcement}
      </span>
      <div className={styles.cardHeading}>
        <h2 id={headingId} ref={headingRef} tabIndex={-1} className={styles.heading}>
          {COPY.formHeading}
        </h2>
        <p className={styles.note}>{COPY.formNote}</p>
      </div>

      {form.errorCount > 0 && (
        <div ref={summaryRef} tabIndex={-1} role="alert" className={`tl-fade-in ${styles.summary}`}>
          <span className={styles.bodyIconBox}>
            <CircleAlert aria-hidden="true" size={16} />
          </span>
          <span className={styles.summaryText}>{summaryText(form.errorCount)}</span>
        </div>
      )}

      <form noValidate aria-busy={isBusy} onSubmit={submit} className={styles.form}>
        <div className={styles.field}>
          <label htmlFor={nameId} className={styles.label}>
            {COPY.nameLabel}
          </label>
          <input
            id={nameId}
            name="name"
            value={values.name}
            onChange={(event) => form.setName(event.target.value)}
            readOnly={isBusy}
            autoComplete="name"
            aria-required="true"
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={`${nameId}-message`}
            className={styles.input}
          />
          <FieldMessage id={`${nameId}-message`} error={errors.name} helper={COPY.nameHelper} />
        </div>

        <div className={styles.field}>
          <label htmlFor={emailId} className={styles.label}>
            {COPY.emailLabel}
          </label>
          <input
            id={emailId}
            name="email"
            type="email"
            inputMode="email"
            value={values.email}
            onChange={(event) => form.setEmail(event.target.value)}
            readOnly={isBusy}
            autoComplete="email"
            aria-required="true"
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? `${emailId}-message` : undefined}
            className={styles.input}
          />
          <FieldMessage id={`${emailId}-message`} error={errors.email} />
        </div>

        <CvField
          file={values.file}
          error={errors.cv}
          isRefused={form.hasCvProblem}
          isBusy={isBusy}
          onChooseFiles={form.chooseFiles}
          onRemove={form.removeFile}
        />

        <ConsentCheckbox
          isChecked={values.consent}
          error={errors.consent}
          isBusy={isBusy}
          onToggle={form.toggleConsent}
        />

        {/* Honeypot (S3-B2): off-screen, hidden from screen readers, never focused, no label, and
            not filled by autofill. A person always sends it empty. */}
        <input
          ref={honeypotRef}
          type="text"
          name={HONEYPOT_FIELD}
          defaultValue=""
          tabIndex={-1}
          aria-hidden="true"
          autoComplete="off"
          className={styles.honeypot}
        />

        {form.banner === "rateLimited" && (
          <div role="alert" className={styles.rateNotice}>
            <span className={styles.bodyIconBox}>
              <Clock aria-hidden="true" size={16} />
            </span>
            <span className={styles.noticeTitle}>{COPY.rateLimited}</span>
          </div>
        )}

        {form.banner === "unexpected" && (
          <div role="alert" className={styles.errorNotice}>
            <span className={styles.bodyIconBox}>
              <CircleAlert aria-hidden="true" size={16} />
            </span>
            <span className={styles.noticeBody}>
              <span className={styles.noticeTexts}>
                <span className={styles.noticeTitle}>{COPY.unexpectedTitle}</span>
                <span className={styles.noticeText}>{COPY.unexpectedText}</span>
              </span>
              <button type="button" onClick={submitWithHoneypot} className={`tl-press ${styles.secondaryButton}`}>
                <RefreshCw aria-hidden="true" size={16} />
                {COPY.tryAgain}
              </button>
            </span>
          </div>
        )}

        <button type="submit" disabled={isBusy} className={`tl-press ${styles.submitButton}`}>
          {isBusy ? (
            <>
              <LoaderCircle aria-hidden="true" size={16} className="tl-spin" />
              <span aria-hidden="true">{COPY.submitting}</span>
              <span className="visually-hidden">{COPY.submittingForScreenReaders}</span>
            </>
          ) : (
            COPY.submit
          )}
        </button>
      </form>
    </section>
  );
}
