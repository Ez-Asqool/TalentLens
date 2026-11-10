"use client";

import { Check, Link2Off } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { COPY, successText } from "../messages";
import styles from "./ApplicationPage.module.css";

type OutcomeBlockProps = { kind: "success"; roleTitle: string } | { kind: "closed" };

// Success and the closed page (design S01, S02): each replaces the whole page below the header and
// moves focus to its heading, the state's one h1 (UI-B10). Shown as a state card with an icon tile
// (owner decision, Day 18 step 12a; the design draws them without a card). The closed card is the
// same for every closed case and never shows the role title (S3-B3, S3-E1).
export function OutcomeBlock(props: OutcomeBlockProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isSuccess = props.kind === "success";

  // In the commit that shows the heading, not in a later task: nothing can read the focus while
  // it is still on the body (the flaky public-page test, Day 21).
  useLayoutEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <div role={isSuccess ? "status" : undefined} className={`tl-enter ${styles.stateCard}`}>
      <span className={`${styles.stateTile} ${isSuccess ? styles.successTile : styles.accentTile}`}>
        {isSuccess ? (
          <Check aria-hidden="true" size={24} className="tl-fade-in" />
        ) : (
          <Link2Off aria-hidden="true" size={24} />
        )}
      </span>
      <h1 ref={headingRef} tabIndex={-1} className={styles.stateTitle}>
        {isSuccess ? COPY.successTitle : COPY.closedTitle}
      </h1>
      <p className={styles.stateText}>{isSuccess ? successText(props.roleTitle) : COPY.closedText}</p>
    </div>
  );
}
