"use client";

import { CircleAlert, Clock, RefreshCw } from "lucide-react";
import { useEffect, useId, useRef, type FormEvent, type Ref } from "react";
import { Button } from "@/components/Button";
import { HONEYPOT_FIELD, HONEYPOT_TICKED_VALUE, honeypotValue } from "../api";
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
  // The role information could not be loaded: the form keeps its shape but is read only and
  // cannot be sent (S3-B13, design frame A07).
  isLocked?: boolean;
};

// The form card (design A02 to A05, E01 to E12, A07): name, email, CV, consent, the hidden
// honeypot, and Submit. Desktop keeps the card in view while the description scrolls (S3-B12).
export function ApplicationForm({ form, formId, headingRef, isLocked = false }: ApplicationFormProps) {
  const id = useId();
  const headingId = `${id}-heading`;
  const nameId = `${id}-name`;
  const emailId = `${id}-email`;
  const summaryRef = useRef<HTMLDivElement>(null);
  const honeypotRef = useRef<HTMLInputElement>(null);
  const { values, errors, isBusy } = form;
  // Busy (a request runs) or locked: nothing can be changed or sent.
  const isInactive = isBusy || isLocked;

  useEffect(() => {
    if (form.summaryFocusRequest > 0) summaryRef.current?.focus();
  }, [form.summaryFocusRequest]);

  const submitWithHoneypot = () => form.submit(honeypotValue(honeypotRef.current?.checked ?? false));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!isLocked) submitWithHoneypot();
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
        <p className={styles.note}>{isLocked ? COPY.formNoteLocked : COPY.formNote}</p>
      </div>

      {/* No role="alert": the summary takes focus, and the live region above says it once (S2-B23
          pattern). */}
      {form.errorCount > 0 && (
        <div ref={summaryRef} tabIndex={-1} className={`tl-fade-in ${styles.summary}`}>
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
            readOnly={isInactive}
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
            readOnly={isInactive}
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
          isBusy={isInactive}
          onChooseFiles={form.chooseFiles}
          onRemove={form.removeFile}
        />

        <ConsentCheckbox
          isChecked={values.consent}
          error={errors.consent}
          isBusy={isInactive}
          onToggle={form.toggleConsent}
        />

        {/* Honeypot (S3-B2): a checkbox, because autofill still filled the hidden text field in
            production even after its neutral name and the opt-outs (D-91); autofill and password
            managers fill text inputs, they do not tick boxes (D-92). Off-screen, hidden from
            screen readers, never focused, no label, unticked by default. Not display:none, which
            many bots skip. The data-* attributes are the opt-outs of 1Password, LastPass,
            Bitwarden, and Dashlane. A person always leaves it unticked. */}
        <input
          ref={honeypotRef}
          type="checkbox"
          name={HONEYPOT_FIELD}
          value={HONEYPOT_TICKED_VALUE}
          tabIndex={-1}
          aria-hidden="true"
          autoComplete="off"
          data-1p-ignore=""
          data-lpignore="true"
          data-bwignore=""
          data-form-type="other"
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
              <Button variant="secondary" icon={RefreshCw} onClick={submitWithHoneypot} hasTabletTouchTarget>
                {COPY.tryAgain}
              </Button>
            </span>
          </div>
        )}

        {/* Busy keeps `disabled` (S3-E15); locked is disabled and drawn in stone (S3-B13). */}
        <Button
          variant="primary"
          type="submit"
          isBusy={isBusy}
          isLocked={isLocked}
          isFullWidth
          hasTabletTouchTarget
        >
          {isBusy ? (
            <>
              <span aria-hidden="true">{COPY.submitting}</span>
              <span className="visually-hidden">{COPY.submittingForScreenReaders}</span>
            </>
          ) : (
            COPY.submit
          )}
        </Button>
      </form>
    </section>
  );
}
