"use client";

import { Check } from "lucide-react";
import { useEffect, useRef } from "react";
import { COPY, successText } from "../messages";
import styles from "./ApplicationPage.module.css";

type OutcomeBlockProps =
  | { kind: "success"; roleTitle: string }
  | { kind: "closed" }
  | { kind: "loadError"; onRetry: () => void };

// Success, the closed page, and the "could not load" block: each replaces the whole page below
// the wordmark. Success and closed move focus to their heading (design S01, S02).
export function OutcomeBlock(props: OutcomeBlockProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const takesFocus = props.kind !== "loadError";

  useEffect(() => {
    if (takesFocus) headingRef.current?.focus();
  }, [takesFocus]);

  return (
    <div role={props.kind === "success" ? "status" : undefined} className={`tl-enter ${styles.outcome}`}>
      {props.kind === "success" ? (
        <span className={styles.successMark}>
          <Check aria-hidden="true" size={24} className="tl-fade-in" />
        </span>
      ) : (
        <span aria-hidden="true" className={styles.outcomeRule} />
      )}
      <h1 ref={headingRef} tabIndex={-1} className={styles.outcomeTitle}>
        {headingOf(props)}
      </h1>
      <p className={styles.outcomeText}>{textOf(props)}</p>
      {props.kind === "loadError" && (
        <button type="button" onClick={props.onRetry} className={`tl-press ${styles.secondaryButton}`}>
          {COPY.tryAgain}
        </button>
      )}
    </div>
  );
}

function headingOf(props: OutcomeBlockProps): string {
  if (props.kind === "success") return COPY.successTitle;
  if (props.kind === "closed") return COPY.closedTitle;
  return COPY.unexpectedTitle;
}

function textOf(props: OutcomeBlockProps): string {
  if (props.kind === "success") return successText(props.roleTitle);
  if (props.kind === "closed") return COPY.closedText;
  return COPY.loadErrorText;
}
