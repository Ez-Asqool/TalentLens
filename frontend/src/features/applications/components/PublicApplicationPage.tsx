"use client";

import { ArrowDown } from "lucide-react";
import { useCallback, useId, useRef, useState, type MouseEvent } from "react";
import { useLoader } from "@/lib/useLoader";
import { getPublicRole, type PublicRole } from "../api";
import { COPY } from "../messages";
import { useApplicationForm, type Outcome } from "../useApplicationForm";
import { ApplicationForm } from "./ApplicationForm";
import { ApplicationSkeleton } from "./ApplicationSkeleton";
import styles from "./ApplicationPage.module.css";
import { OutcomeBlock } from "./OutcomeBlock";
import { RoleDescription } from "./RoleDescription";

// The public application page /apply/[token] (Spec 3): no account, no session. Its states are the
// design's: loading, the form, success, and the closed page, which is the same for every closed
// case and never shows the role title (S3-B3). The role title never goes into the tab title.
export function PublicApplicationPage({ token }: { token: string }) {
  const load = useCallback(() => getPublicRole(token), [token]);
  const { state, retry } = useLoader(load);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span className={styles.headerInner}>
          <span className={styles.wordmark}>{COPY.wordmark}</span>
        </span>
      </header>
      <main className={styles.main}>
        {outcome === "success" && state.kind === "loaded" && (
          <OutcomeBlock kind="success" roleTitle={state.data.title} />
        )}
        {(outcome === "closed" || state.kind === "notFound") && <OutcomeBlock kind="closed" />}
        {outcome === null && state.kind === "loading" && <ApplicationSkeleton />}
        {outcome === null && state.kind === "error" && <OutcomeBlock kind="loadError" onRetry={retry} />}
        {outcome === null && state.kind === "loaded" && (
          <ApplyView token={token} role={state.data} onOutcome={setOutcome} />
        )}
      </main>
    </div>
  );
}

type ApplyViewProps = {
  token: string;
  role: PublicRole;
  onOutcome: (outcome: Outcome) => void;
};

function ApplyView({ token, role, onOutcome }: ApplyViewProps) {
  const form = useApplicationForm(token, onOutcome);
  const formId = `${useId()}-form`;
  const formHeadingRef = useRef<HTMLHeadingElement>(null);

  // "Apply now" (tablet and mobile) moves focus to the form heading (S3-B12).
  const jumpToForm = (event: MouseEvent) => {
    event.preventDefault();
    formHeadingRef.current?.focus();
  };

  return (
    <div className={`tl-enter ${styles.layout}`}>
      <article aria-labelledby={`${formId}-title`} className={styles.article}>
        <div className={styles.titleBlock}>
          <div className={styles.titleGroup}>
            <h1 id={`${formId}-title`} className={styles.title}>
              {role.title}
            </h1>
            <span aria-hidden="true" className={styles.titleRule} />
          </div>
          <a href={`#${formId}`} onClick={jumpToForm} className={`tl-press ${styles.applyNow}`}>
            {COPY.applyNow}
            <ArrowDown aria-hidden="true" size={16} />
          </a>
        </div>
        <div className={styles.about}>
          <div className={styles.aboutLabelRow}>
            <span className={styles.aboutLabel}>{COPY.aboutRole}</span>
            <span aria-hidden="true" className={styles.aboutLine} />
          </div>
          <RoleDescription description={role.description} />
        </div>
        <div className={styles.readyToApply}>
          <span aria-hidden="true" className={styles.divider} />
          <p className={styles.readyText}>{COPY.readyToApply}</p>
        </div>
      </article>
      <ApplicationForm form={form} formId={formId} headingRef={formHeadingRef} />
    </div>
  );
}
