import { Check, Sparkles } from "lucide-react";
import { useId, type CSSProperties, type ReactNode } from "react";
import { FIT_ICONS, FIT_WORDS, type FitLabelCode } from "./FitLabel";
import { ScoreRing } from "./ScoreRing";
import styles from "./EvaluationCards.module.css";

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

// The evaluation as cards on the peach page (docs/design/Candidate Details.dc.html, Evaluation
// tab): Score card with the ring (D-65, S5-B25), Years card, AI summary card, Strengths and Gaps,
// Interview focus areas. Built to be reused by the evaluation page later; the panel of Spec 5 adds
// its notes and Re-evaluate through the summary card's slots. Every text is a React text node, so
// HTML in it is shown as typed and never runs (S5-AC23).

const AI_NOTICE = "AI-generated assessment. The decision is yours.";

type CardArea = "score" | "scoreWide" | "years" | "summary" | "reason" | "strengths" | "gaps" | "focus";

// The cards rise in one after another, two stagger steps apart (the design's rise(n)).
function enterStyle(order: number): CSSProperties {
  return { "--i": order * 2 } as CSSProperties;
}

// The grid of the cards: six columns from 600px, one column below (design).
export function EvaluationGrid({ isBusy = false, children }: { isBusy?: boolean; children: ReactNode }) {
  return (
    <div aria-busy={isBusy} className={styles.grid}>
      {children}
    </div>
  );
}

type EvaluationCardProps = {
  area: CardArea;
  order: number;
  labelledBy?: string;
  label?: string;
  className?: string;
  children: ReactNode;
};

// One white card in a grid area. Exported for the panel's own cards (the failed "What happened").
export function EvaluationCard({ area, order, labelledBy, label, className = "", children }: EvaluationCardProps) {
  return (
    <section
      aria-labelledby={labelledBy}
      aria-label={label}
      style={enterStyle(order)}
      className={`tl-enter ${styles.card} ${styles[area]} ${className}`}
    >
      {children}
    </section>
  );
}

function AiNotice({ line }: { line?: string }) {
  return (
    <div className={styles.info}>
      <span className={styles.notice}>
        <span className={styles.noticeIconBox}>
          <Sparkles aria-hidden="true" size={13} className={styles.accentIcon} />
        </span>
        {AI_NOTICE}
      </span>
      {line && <span className={styles.infoLine}>{line}</span>}
    </div>
  );
}

type ScoreShellProps = {
  isWide?: boolean;
  ring: ReactNode;
  head: ReactNode;
  infoLine?: string;
};

function ScoreShell({ isWide = false, ring, head, infoLine }: ScoreShellProps) {
  const headingId = useId();
  return (
    <EvaluationCard area={isWide ? "scoreWide" : "score"} order={0} labelledBy={headingId} className={styles.scoreCard}>
      <h2 id={headingId} className="visually-hidden">
        Fit score
      </h2>
      <div className={styles.ringBox}>{ring}</div>
      <div className={styles.scoreText}>
        <div className={styles.head}>{head}</div>
        <AiNotice line={infoLine} />
      </div>
    </EvaluationCard>
  );
}

// Evaluated: the ring with the score, the fit label, the notice, and the meta line.
export function ResultScoreCard({ evaluation, meta }: { evaluation: Evaluation; meta: string }) {
  const FitIcon = FIT_ICONS[evaluation.fitLabel];
  return (
    <ScoreShell
      ring={<ScoreRing score={evaluation.score} fit={evaluation.fitLabel} evaluationId={evaluation.evaluatedAt} />}
      head={
        <h3 className={styles.fitTitle}>
          <FitIcon aria-hidden="true" size={22} className={styles[`fit_${evaluation.fitLabel}`]} />
          {FIT_WORDS[evaluation.fitLabel]}
        </h3>
      }
      infoLine={meta}
    />
  );
}

// Processing, first evaluation: a pulsing dot in an empty ring and "Evaluating…" (design E2).
export function PendingScoreCard() {
  return (
    <ScoreShell
      ring={
        <span aria-hidden="true" className={styles.emptyRing}>
          <span className={styles.ringPulse} />
        </span>
      }
      head={
        <h3 role="status" className={styles.fitTitle}>
          Evaluating…
        </h3>
      }
      infoLine="The result appears here automatically."
    />
  );
}

// Failed with no result: no score, "Evaluation failed" and the reason; the card spans the row
// (design E4, E5).
export function FailedScoreCard({ reasonTitle }: { reasonTitle: string }) {
  return (
    <ScoreShell
      isWide
      ring={
        <span className={styles.emptyRing}>
          <span className={styles.noScore}>
            <span aria-hidden="true" className={styles.noScoreDash}>
              —
            </span>
            <span className={styles.noScoreText}>No score</span>
          </span>
        </span>
      }
      head={
        <>
          <span className={styles.failedOverline}>Evaluation failed</span>
          <h3 className={styles.fitTitle}>{reasonTitle}</h3>
        </>
      }
    />
  );
}

// Years are an AI estimate wherever shown (S4-B16, S5-AC20); empty is "Not estimated" (S4-E17).
export function YearsCard({ years }: { years: number | null }) {
  const headingId = useId();
  return (
    <EvaluationCard area="years" order={5} labelledBy={headingId} className={styles.yearsCard}>
      <h2 id={headingId} className={styles.yearsTitle}>
        Years of experience
      </h2>
      {years === null ? (
        <span className={styles.notEstimated}>Not estimated</span>
      ) : (
        <>
          <span className={styles.yearsValue}>
            <span className={styles.yearsNumber}>{years}</span>
            <span className={styles.yearsUnit}>{years === 1 ? "year" : "years"}</span>
          </span>
          <span className={styles.aiTag}>
            <Sparkles aria-hidden="true" size={12} />
            AI estimate
          </span>
        </>
      )}
    </EvaluationCard>
  );
}

type SummaryCardProps = {
  summary: string;
  // Notes above the text (Spec 5 states: running, failed re-evaluation, older criteria, truncated).
  notes?: ReactNode;
  // The action at the top right (Re-evaluate with its reason, on the details page only).
  action?: ReactNode;
};

// The AI summary on the AI card colour, with the "AI" chip (design).
export function SummaryCard({ summary, notes, action }: SummaryCardProps) {
  const headingId = useId();
  return (
    <EvaluationCard area="summary" order={1} labelledBy={headingId} className={styles.summaryCard}>
      <h2 id={headingId} className="visually-hidden">
        Summary
      </h2>
      <span aria-hidden="true" className={styles.aiChip}>
        <Sparkles aria-hidden="true" size={12} />
        AI
      </span>
      {action && <div className={styles.summaryAction}>{action}</div>}
      {notes && <div className={styles.summaryNotes}>{notes}</div>}
      <p className={styles.summaryText}>{summary}</p>
    </EvaluationCard>
  );
}

type ListKind = "strengths" | "gaps" | "focus";

const LIST_TITLES: Record<ListKind, string> = {
  strengths: "Strengths",
  gaps: "Gaps",
  focus: "Interview focus areas",
};

const LIST_ORDER: Record<ListKind, number> = { strengths: 2, gaps: 3, focus: 4 };

function ItemListCard({ kind, items }: { kind: ListKind; items: string[] }) {
  const headingId = useId();
  return (
    <EvaluationCard area={kind} order={LIST_ORDER[kind]} labelledBy={headingId}>
      <h2 id={headingId} className={styles.cardTitle}>
        {LIST_TITLES[kind]}
        {/* The space keeps the count a separate word for screen readers ("Strengths 4"). */}
        {items.length > 0 && (
          <>
            {" "}
            <span className={styles.count}>{items.length}</span>
          </>
        )}
      </h2>
      {items.length > 0 ? (
        <ul className={`${styles.items} ${kind === "focus" ? styles.focusItems : ""}`}>
          {items.map((item, index) => (
            <li key={index} className={styles.item}>
              <ItemMarker kind={kind} number={index + 1} />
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
    </EvaluationCard>
  );
}

// A green dot for strengths, a neutral bar for gaps (never a warning colour), a number for focus.
function ItemMarker({ kind, number }: { kind: ListKind; number: number }) {
  if (kind === "focus") {
    return (
      <span aria-hidden="true" className={styles.number}>
        {number}
      </span>
    );
  }
  return (
    <span aria-hidden="true" className={styles.markerBox}>
      <span className={kind === "strengths" ? styles.strengthDot : styles.gapBar} />
    </span>
  );
}

// Strengths, Gaps, and Interview focus areas.
export function ItemListCards({ evaluation }: { evaluation: Evaluation }) {
  return (
    <>
      <ItemListCard kind="strengths" items={evaluation.strengths} />
      <ItemListCard kind="gaps" items={evaluation.gaps} />
      <ItemListCard kind="focus" items={evaluation.interviewFocus} />
    </>
  );
}

const PLACEHOLDERS: { title: string; area: CardArea; bars: number; isTall: boolean }[] = [
  { title: "Years of experience", area: "years", bars: 1, isTall: true },
  { title: "AI summary", area: "summary", bars: 1, isTall: true },
  { title: "Strengths", area: "strengths", bars: 3, isTall: false },
  { title: "Gaps", area: "gaps", bars: 3, isTall: false },
  { title: "Interview focus areas", area: "focus", bars: 3, isTall: false },
];

// While the first evaluation runs: the other cards as quiet placeholders, hidden from screen
// readers (the Score card says "Evaluating…").
export function PlaceholderCards() {
  return (
    <>
      {PLACEHOLDERS.map((placeholder, index) => (
        <section
          key={placeholder.title}
          aria-hidden="true"
          style={enterStyle(index + 1)}
          className={`tl-enter ${styles.card} ${styles[placeholder.area]}`}
        >
          <span className={styles.placeholderTitle}>{placeholder.title}</span>
          {Array.from({ length: placeholder.bars }, (_, barIndex) => (
            <span key={barIndex} className={`tl-skeleton ${styles.placeholderBar} ${placeholder.isTall ? styles.tallBar : ""}`} />
          ))}
        </section>
      ))}
    </>
  );
}

type EvaluationCardsProps = {
  evaluation: Evaluation;
  meta: string;
  notes?: ReactNode;
  action?: ReactNode;
  isBusy?: boolean;
};

// The full result: Score and Years, the summary, the three lists.
export function EvaluationCards({ evaluation, meta, notes, action, isBusy = false }: EvaluationCardsProps) {
  return (
    <EvaluationGrid isBusy={isBusy}>
      <ResultScoreCard evaluation={evaluation} meta={meta} />
      <YearsCard years={evaluation.estimatedYears} />
      <SummaryCard summary={evaluation.summary} notes={notes} action={action} />
      <ItemListCards evaluation={evaluation} />
    </EvaluationGrid>
  );
}
