"use client";

import { useEffect, useMemo, type CSSProperties } from "react";
import { MAX_SCORE, MIN_SCORE } from "@/lib/constants";
import { FIT_WORDS, type FitLabelCode } from "./FitLabel";
import { useCountUp } from "./useCountUp";
import styles from "./ScoreRing.module.css";

// The geometry of the design's ring (Candidate Details): a 200-unit square, radius 88, stroke 12.
// SVG user units, not CSS sizes; the ring is scaled to its token size by CSS.
const CENTRE = 100;
const RADIUS = 88;
const STROKE_WIDTH = 12;
// The small rings of the comparison cards and score strip have a thicker stroke, so they read at
// 52px and 44px (Comparison Dialog.dc.html).
const STROKE_WIDTH_SMALL = 20;
// pathLength makes the dash run from 0 to 100, so the offset is "100 minus the score" whatever
// the real circumference is.
const PATH_LENGTH = 100;

// Evaluations whose fill has already played in this page load, in memory only (not browser
// storage). The fill plays once per evaluation and not again when the ring mounts again, for
// example after a tab switch (S5-B25, D-65 amendment).
const playedEvaluationIds = new Set<string>();

type ScoreRingProps = {
  score: number;
  // The backend's fit label: it chooses the tone, so the browser holds no score thresholds (S5-B26).
  fit: FitLabelCode;
  // The evaluation the score belongs to: a new evaluation plays the fill again.
  evaluationId: string;
  // "small" is the ring of a comparison card and "extraSmall" the ring of the comparison's score
  // strip (D-78); "default" is Candidate details and the evaluation page.
  size?: "default" | "small" | "extraSmall";
  // The comparison plays the fill every time it opens, ignoring the played record (S7-B24).
  replay?: boolean;
  // The fill and the count-up start --tl-stagger × staggerIndex late (S7-B24).
  staggerIndex?: number;
};

function clampScore(score: number): number {
  return Math.min(MAX_SCORE, Math.max(MIN_SCORE, score));
}

export function scoreRingName(score: number, fit: FitLabelCode): string {
  return `Score ${score} out of ${MAX_SCORE}, ${FIT_WORDS[fit]}`;
}

// The fit score as a ring in its score tone, with the number inside (D-65, S5-B25, S5-B26). One
// image for screen readers, named with the final score from the first render; the counting
// number is hidden from them. The fill's stroke-dashoffset animation is a named motion exception
// (NFR-28); it lives only in ScoreRing.module.css and is off under reduced motion (tokens.css).
export function ScoreRing({ score, fit, evaluationId, size = "default", replay = false, staggerIndex = 0 }: ScoreRingProps) {
  const shownScore = clampScore(score);
  const isSmall = size !== "default";
  const strokeWidth = isSmall ? STROKE_WIDTH_SMALL : STROKE_WIDTH;
  // The filled part of the dash, from 0 to PATH_LENGTH. Multiplied before dividing, so a whole
  // score gives a whole offset.
  const filledLength = (PATH_LENGTH * (shownScore - MIN_SCORE)) / (MAX_SCORE - MIN_SCORE);
  const isFillAnimated = useMemo(
    () => replay || !playedEvaluationIds.has(evaluationId),
    [replay, evaluationId],
  );
  const countedScore = useCountUp({
    from: MIN_SCORE,
    to: shownScore,
    isAnimated: isFillAnimated && filledLength > 0,
    staggerIndex,
    runKey: evaluationId,
  });

  useEffect(() => {
    if (!replay) playedEvaluationIds.add(evaluationId);
  }, [replay, evaluationId]);

  const sizeClassNames = { default: "", small: styles.small, extraSmall: `${styles.small} ${styles.extraSmall}` };
  const ringClassName = [styles.ring, styles[fit], sizeClassNames[size]].join(" ").trim();
  const staggerStyle = { "--ring-stagger-index": staggerIndex } as CSSProperties;

  return (
    <div role="img" aria-label={scoreRingName(shownScore, fit)} className={ringClassName}>
      <svg viewBox={`0 0 ${CENTRE * 2} ${CENTRE * 2}`} aria-hidden="true" focusable="false" className={styles.svg}>
        <circle cx={CENTRE} cy={CENTRE} r={RADIUS} strokeWidth={strokeWidth} className={styles.track} />
        {filledLength > 0 && (
          <circle
            key={evaluationId}
            data-testid="score-ring-fill"
            cx={CENTRE}
            cy={CENTRE}
            r={RADIUS}
            strokeWidth={strokeWidth}
            pathLength={PATH_LENGTH}
            strokeDasharray={`${PATH_LENGTH} ${PATH_LENGTH}`}
            strokeDashoffset={PATH_LENGTH - filledLength}
            transform={`rotate(-90 ${CENTRE} ${CENTRE})`}
            style={staggerStyle}
            className={`${styles.fill} ${isFillAnimated ? styles.fillAnimated : ""}`}
          />
        )}
      </svg>
      <div aria-hidden="true" className={styles.text}>
        <span data-testid="score-ring-number" className={styles.number}>
          {countedScore}
        </span>
        {!isSmall && <span className={styles.outOf}>/ {MAX_SCORE}</span>}
      </div>
    </div>
  );
}
