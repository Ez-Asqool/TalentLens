"use client";

import { Check } from "lucide-react";
import { useEffect, useRef } from "react";
import { COPY, successText } from "../messages";
import styles from "./ApplicationPage.module.css";

type OutcomeBlockProps = { kind: "success"; roleTitle: string } | { kind: "closed" };

// Success and the closed page: each replaces the whole page below the wordmark and moves focus to
// its heading (design S01, S02).
export function OutcomeBlock(props: OutcomeBlockProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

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
    </div>
  );
}

function headingOf(props: OutcomeBlockProps): string {
  return props.kind === "success" ? COPY.successTitle : COPY.closedTitle;
}

function textOf(props: OutcomeBlockProps): string {
  return props.kind === "success" ? successText(props.roleTitle) : COPY.closedText;
}
