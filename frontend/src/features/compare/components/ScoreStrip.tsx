"use client";

import { Award } from "lucide-react";
import { ScoreRing, scoreRingName } from "@/components/ScoreRing";
import { STRIP_LABEL, candidateLabel, stripItemLabel, stripNames } from "../copy";
import type { RankedColumn } from "../ordering";
import styles from "./Comparison.module.css";

type ScoreStripProps = {
  // The cards in score order (S7-B21).
  rankedColumns: RankedColumn[];
  // Scrolls to that candidate's card and focuses its name (S7-B23).
  onChoose: (candidateId: string) => void;
};

// Tablet and phone: every compared candidate's ring in the cards' order, the top ones marked, above
// the stacked cards (S7-B20, S7-B23). Each item is a button at least 44px high with no pressed
// state, because it moves to a card instead of choosing one. Its rings play with the cards' rings,
// one column after the other (S7-B24).
export function ScoreStrip({ rankedColumns, onChoose }: ScoreStripProps) {
  const columns = rankedColumns.map((ranked) => ranked.column);
  const names = stripNames(columns);
  return (
    <ul aria-label={STRIP_LABEL} className={styles.strip}>
      {rankedColumns.map(({ column, isTopMatch }, index) => (
        <li key={column.candidateId} className={styles.stripItem}>
          <button
            type="button"
            aria-label={stripItemLabel(candidateLabel(column, columns), scoreRingName(column.score, column.fitLabel), isTopMatch)}
            onClick={() => onChoose(column.candidateId)}
            className={`${styles.stripButton} ${isTopMatch ? styles.stripTopMatch : ""}`}
          >
            {isTopMatch && (
              <span aria-hidden="true" className={styles.stripMarker}>
                <Award size={11} />
              </span>
            )}
            <ScoreRing
              score={column.score}
              fit={column.fitLabel}
              evaluationId={column.evaluationId}
              size="extraSmall"
              replay
              staggerIndex={index}
            />
            <span className={styles.stripName}>{names[index]}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
