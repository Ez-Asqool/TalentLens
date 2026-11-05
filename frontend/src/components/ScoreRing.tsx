"use client";

import { useEffect, useMemo } from "react";
import { MAX_SCORE, MIN_SCORE } from "@/lib/constants";
import styles from "./ScoreRing.module.css";

// The geometry of the design's ring (Candidate Details): a 200-unit square, radius 88, stroke 12.
// SVG user units, not CSS sizes; the ring is scaled to its token size by CSS.
const CENTRE = 100;
const RADIUS = 88;
const STROKE_WIDTH = 12;
// The small ring of the comparison cards has a thicker stroke, so it reads at 68px (Comparison
// Dialog.dc.html).
const STROKE_WIDTH_SMALL = 14;
// pathLength makes the dash run from 0 to 100, so the offset is "100 minus the score" whatever
// the real circumference is.
const PATH_LENGTH = 100;

// Evaluations whose fill has already played in this page session. The fill plays once per
// evaluation and not again when the ring mounts again, for example after a tab switch (S5-B25,
// architecture section 10, "Score ring").
const playedEvaluationIds = new Set<string>();

type ScoreRingProps = {
  score: number;
  // The evaluation the score belongs to: a new evaluation plays the fill again.
  evaluationId: string;
  // "small" is the 68px ring of the comparison cards (D-76); "default" is Candidate details and
  // the evaluation page.
  size?: "default" | "small";
};

function clampScore(score: number): number {
  return Math.min(MAX_SCORE, Math.max(MIN_SCORE, score));
}

// The fit score as a ring with the number inside (D-65). The page places the FitLabel next to it.
// The fill's stroke-dashoffset animation is one of the named motion exceptions (NFR-28); it
// lives only in ScoreRing.module.css and is off under reduced motion (tokens.css), which draws the
// ring full at once.
export function ScoreRing({ score, evaluationId, size = "default" }: ScoreRingProps) {
  const shownScore = clampScore(score);
  const isSmall = size === "small";
  const strokeWidth = isSmall ? STROKE_WIDTH_SMALL : STROKE_WIDTH;
  // The filled part of the dash, from 0 to PATH_LENGTH. Multiplied before dividing, so a whole
  // score gives a whole offset.
  const filledLength = (PATH_LENGTH * (shownScore - MIN_SCORE)) / (MAX_SCORE - MIN_SCORE);
  const isFillAnimated = useMemo(() => !playedEvaluationIds.has(evaluationId), [evaluationId]);

  useEffect(() => {
    playedEvaluationIds.add(evaluationId);
  }, [evaluationId]);

  return (
    <div className={isSmall ? `${styles.ring} ${styles.small}` : styles.ring}>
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
            className={`${styles.fill} ${isFillAnimated ? styles.fillAnimated : ""}`}
          />
        )}
      </svg>
      <div className={styles.text}>
        <span className="visually-hidden">Fit score</span>
        <span className={styles.number}>{shownScore}</span>
        <span className={styles.outOf}>/ {MAX_SCORE}</span>
      </div>
    </div>
  );
}
