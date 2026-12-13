"use client";

import { ArrowDown, RefreshCw, TriangleAlert } from "lucide-react";
import { useCallback, useId, useRef, useState, type MouseEvent } from "react";
import { StaticBrandLockup } from "@/components/BrandLockup";
import { Button } from "@/components/Button";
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
// design's: loading, the form, success, the closed page, which is the same for every closed case
// and never shows the role title (S3-B3), and the role information error, which keeps the form
// locked in place (S3-B13). Each state has exactly one h1 (UI-B10). The role title never goes
// into the tab title.
export function PublicApplicationPage({ token }: { token: string }) {
  const load = useCallback(() => getPublicRole(token), [token]);
  const { state, retry } = useLoader(load);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  return (
    <div className={styles.page}>
      {/* The static lockup in every state; the page links nowhere, so no recruiter link (D-72, D-77). */}
      <header className={styles.header}>
        <span className={styles.headerInner}>
          <StaticBrandLockup />
        </span>
      </header>
      <main className={styles.main}>
        {outcome === "success" && state.kind === "loaded" && (
          <OutcomeBlock kind="success" roleTitle={state.data.title} />
        )}
        {(outcome === "closed" || state.kind === "notFound") && <OutcomeBlock kind="closed" />}
        {outcome === null && state.kind === "loading" && <ApplicationSkeleton />}
        {outcome === null && state.kind === "error" && (
          <ApplyView token={token} role={null} onOutcome={setOutcome} onRetryRole={retry} />
        )}
        {outcome === null && state.kind === "loaded" && (
          <ApplyView token={token} role={state.data} onOutcome={setOutcome} onRetryRole={retry} />
        )}
      </main>
    </div>
  );
}

type ApplyViewProps = {
  token: string;
  // Null when the role information could not be loaded: the form is shown locked (S3-B13).
  role: PublicRole | null;
  onOutcome: (outcome: Outcome) => void;
  onRetryRole: () => void;
};

function ApplyView({ token, role, onOutcome, onRetryRole }: ApplyViewProps) {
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
        {role === null ? (
          <RoleError headingId={`${formId}-title`} onRetry={onRetryRole} />
        ) : (
          <RoleText role={role} formId={formId} onApplyNow={jumpToForm} />
        )}
      </article>
      <ApplicationForm form={form} formId={formId} headingRef={formHeadingRef} isLocked={role === null} />
    </div>
  );
}

type RoleTextProps = {
  role: PublicRole;
  formId: string;
  onApplyNow: (event: MouseEvent) => void;
};

// The role title, "Apply now" (tablet and mobile), the description, and "Ready to apply?".
function RoleText({ role, formId, onApplyNow }: RoleTextProps) {
  return (
    <>
      <div className={styles.titleBlock}>
        <div className={styles.titleGroup}>
          <h1 id={`${formId}-title`} className={styles.title}>
            {role.title}
          </h1>
          <span aria-hidden="true" className={styles.titleRule} />
        </div>
        <a href={`#${formId}`} onClick={onApplyNow} className={`tl-press ${styles.applyNow}`}>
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
    </>
  );
}

// "Role information couldn’t be loaded" where the title and description go, with Try again (design
// frame A07): a left-aligned state card beside the locked form. No role title is shown; the card's
// title is the page's h1.
function RoleError({ headingId, onRetry }: { headingId: string; onRetry: () => void }) {
  return (
    <div role="alert" className={`tl-enter ${styles.roleError}`}>
      <span className={`${styles.stateTile} ${styles.errorTile}`}>
        <TriangleAlert aria-hidden="true" size={24} />
      </span>
      <h1 id={headingId} className={styles.roleErrorTitle}>
        {COPY.roleErrorTitle}
      </h1>
      <p className={styles.roleErrorText}>{COPY.roleErrorText}</p>
      <div className={styles.roleErrorAction}>
        <Button variant="secondary" icon={RefreshCw} onClick={onRetry} hasTabletTouchTarget>
          {COPY.tryAgain}
        </Button>
      </div>
    </div>
  );
}
