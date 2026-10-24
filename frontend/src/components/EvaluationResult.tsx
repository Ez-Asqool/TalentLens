import { Check, CircleMinus, CirclePlus, MessageCircleQuestion, type LucideIcon } from "lucide-react";
import type { CSSProperties } from "react";
import { FIT_POSSIBLE_MIN_SCORE, FIT_STRONG_MIN_SCORE, MAX_SCORE, MIN_SCORE } from "@/lib/constants";
import { FitLabel, type FitLabelCode } from "./FitLabel";
import styles from "./EvaluationResult.module.css";

// One stored evaluation as the screens show it (Spec 5 Output table). It has no model and no
// prompt version: the backend never sends them (S5-AC25).
export type Evaluation = {
  score: number;
  // Derived by the backend from the score (D-22).
  fitLabel: FitLabelCode;
  summary: string;
  strengths: string[];
  gaps: string[];
  interviewFocus: string[];
  // Null when the AI could not estimate it (S4-E17).
  estimatedYears: number | null;
  criteriaVersion: number;
  evaluatedAt: string;
  textTruncated: boolean;
  criteriaOutdated: boolean;
};

// The marks under the score bar: both ends and the two fit thresholds.
export const SCORE_TICKS = [MIN_SCORE, FIT_POSSIBLE_MIN_SCORE, FIT_STRONG_MIN_SCORE, MAX_SCORE];
// The thresholds also cut the bar itself.
const THRESHOLD_TICKS = [FIT_POSSIBLE_MIN_SCORE, FIT_STRONG_MIN_SCORE];

export function scorePosition(score: number): number {
  return (score - MIN_SCORE) / (MAX_SCORE - MIN_SCORE);
}

// The result part of an evaluation (architecture.md section 13): score with bar and fit label,
// summary, strengths, gaps, interview focus areas, and the years estimate. Every text is a React
// text node, so HTML in it is shown as typed and never runs (S5-AC23).
export function EvaluationResult({ evaluation }: { evaluation: Evaluation }) {
  return (
    <div className={styles.result}>
      <ScoreBlock score={evaluation.score} fit={evaluation.fitLabel} />
      <section className={styles.block}>
        <h3 className={styles.overline}>Summary</h3>
        <p className={styles.summary}>{evaluation.summary}</p>
      </section>
      <div className={styles.lists}>
        <ItemList title="Strengths" icon={CirclePlus} tone="accent" items={evaluation.strengths} />
        <ItemList title="Gaps" icon={CircleMinus} tone="brass" items={evaluation.gaps} />
        <ItemList
          title="Interview focus areas"
          icon={MessageCircleQuestion}
          tone="muted"
          items={evaluation.interviewFocus}
          isWide
        />
      </div>
      <Years years={evaluation.estimatedYears} />
    </div>
  );
}

function ScoreBlock({ score, fit }: { score: number; fit: FitLabelCode }) {
  return (
    <div className={styles.scoreBlock}>
      <div className={styles.scoreLine}>
        <div className={styles.scoreText}>
          <span className={styles.overline}>Fit score</span>
          <span className={styles.scoreValue}>
            <span className={styles.scoreNumber}>{score}</span>
            <span className={styles.scoreMax}>/ {MAX_SCORE}</span>
          </span>
        </div>
        <span className={styles.fit}>
          <FitLabel fit={fit} />
        </span>
      </div>
      {/* The bar repeats the number above, so screen readers skip it. The fill moves with
          transform only (D-42) and grows again when the score changes. */}
      <div aria-hidden="true" className={styles.scale}>
        <div className={styles.bar}>
          <span
            key={score}
            className={`tl-grow-x ${styles.fill}`}
            style={{ transform: `scaleX(${scorePosition(score)})` }}
          />
          {THRESHOLD_TICKS.map((tick) => (
            <span key={tick} data-tick={tick} className={styles.tick} style={positionStyle(tick)} />
          ))}
        </div>
        <div className={styles.tickLabels}>
          {SCORE_TICKS.map((tick) => (
            <span key={tick} className={tickLabelClass(tick)} style={positionStyle(tick)}>
              {tick}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function positionStyle(score: number): CSSProperties {
  return { left: `${scorePosition(score) * 100}%` };
}

function tickLabelClass(tick: number): string {
  if (tick === MIN_SCORE) return `${styles.tickLabel} ${styles.tickLabelStart}`;
  if (tick === MAX_SCORE) return `${styles.tickLabel} ${styles.tickLabelEnd}`;
  return styles.tickLabel;
}

type ItemListProps = {
  title: string;
  icon: LucideIcon;
  tone: "accent" | "brass" | "muted";
  items: string[];
  // Interview focus areas take the full width on desktop and tablet.
  isWide?: boolean;
};

function ItemList({ title, icon: Icon, tone, items, isWide = false }: ItemListProps) {
  return (
    <section className={`${styles.list} ${isWide ? styles.wide : ""}`}>
      <h3 className={styles.listTitle}>
        <Icon aria-hidden="true" size={16} className={styles[tone]} />
        {title}
        {/* The space keeps the count a separate word for screen readers ("Strengths 4"). */}
        {items.length > 0 && (
          <>
            {" "}
            <span className={styles.count}>{items.length}</span>
          </>
        )}
      </h3>
      {items.length > 0 ? (
        <ul className={styles.items}>
          {items.map((item, index) => (
            <li key={index} className={styles.item}>
              <span aria-hidden="true" className={styles.bulletBox}>
                <span className={`${styles.bullet} ${styles[`${tone}Bullet`]}`} />
              </span>
              <span className={styles.itemText}>{item}</span>
            </li>
          ))}
        </ul>
      ) : (
        // Only gaps can be empty (S5-E5).
        <p className={styles.empty}>
          <Check aria-hidden="true" size={16} />
          No gaps identified
        </p>
      )}
    </section>
  );
}

// Years are an AI estimate wherever shown (S4-B16, S5-AC20).
function Years({ years }: { years: number | null }) {
  return (
    <div className={styles.years}>
      <span className={styles.overline}>Years of experience</span>
      {years === null ? (
        <span className={styles.notEstimated}>Not estimated</span>
      ) : (
        <span className={styles.yearsValue}>
          <span className={styles.yearsNumber}>{years === 1 ? "1 year" : `${years} years`}</span>
          <span className={styles.aiTag}>AI estimate</span>
        </span>
      )}
    </div>
  );
}
