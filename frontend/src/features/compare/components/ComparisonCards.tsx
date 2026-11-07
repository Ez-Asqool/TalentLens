import {
  Briefcase,
  CalendarClock,
  Check,
  CircleMinus,
  CirclePlus,
  ExternalLink,
  Gauge,
  MessageCircleQuestionMark,
  RotateCcwClock,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { FitLabel } from "@/components/FitLabel";
import { ScoreRing } from "@/components/ScoreRing";
import { yearsText } from "@/lib/countText";
import { formatDateTime } from "@/lib/dates";
import { initialsOf } from "@/lib/initials";
import { NOT_ESTIMATED, NO_GAPS, newerEvaluationText, openEvaluationLabel } from "../copy";
import type { ComparisonColumn } from "../types";
import styles from "./Comparison.module.css";

type ComparisonCardsProps = {
  // The cards to show, in selection order (S7-B6): all of them, or the chosen one on phone (S7-B20).
  columns: ComparisonColumn[];
  // Every column of the comparison, so two cards with the same name are told apart (S7-E7).
  allColumns: ComparisonColumn[];
  evaluationHref: (candidateId: string, evaluationId: string) => string;
};

// One card per candidate on one shared row grid, so the same part of every card lines up (S7-B19,
// D-76). Every card has the same styles, with no rank, sort, or highlight, and every ring the same
// colour (S7-B8, S7-AC23). Every text is React text, never HTML (S7-AC15).
export function ComparisonCards({ columns, allColumns, evaluationHref }: ComparisonCardsProps) {
  // The grid's columns and minimum width depend on the number of cards (Comparison.module.css).
  const columnCount = { "--compare-columns": columns.length } as CSSProperties;
  return (
    <div className={styles.cards} style={columnCount}>
      {columns.map((column) => (
        <CandidateCard
          key={column.candidateId}
          column={column}
          groupLabel={groupLabel(column, allColumns)}
          href={evaluationHref(column.candidateId, column.evaluationId)}
        />
      ))}
    </div>
  );
}

// The card's name for screen readers; the email is added when another card has the same name.
function groupLabel(column: ComparisonColumn, allColumns: ComparisonColumn[]): string {
  const isNameShared = allColumns.filter((other) => other.name === column.name).length > 1;
  return isNameShared ? `${column.name} (${column.email})` : column.name;
}

type CandidateCardProps = { column: ComparisonColumn; groupLabel: string; href: string };

// The parts in the order of S7-B19; each is one row of the shared grid.
function CandidateCard({ column, groupLabel, href }: CandidateCardProps) {
  return (
    <article role="group" aria-label={groupLabel} className={styles.card}>
      <CardHead column={column} href={href} />
      <FitScore column={column} />
      <Part label="Years of experience" icon={Briefcase}>
        <Years years={column.estimatedYears} />
      </Part>
      <Part label="Evaluated" icon={CalendarClock}>
        <span className={styles.date}>{formatDateTime(column.evaluatedAt)}</span>
      </Part>
      <Part label="Summary" icon={Sparkles} isIconAccent>
        <p className={styles.summary}>{column.summary}</p>
      </Part>
      <Part label="Strengths" icon={CirclePlus} isList>
        <ItemList items={column.strengths} marker="strength" />
      </Part>
      <Part label="Gaps" icon={CircleMinus} isList>
        <Gaps gaps={column.gaps} />
      </Part>
      <Part label="Interview focus areas" icon={MessageCircleQuestionMark} isList isLast>
        <ItemList items={column.interviewFocus} marker="focus" />
      </Part>
    </article>
  );
}

// Name and email tell two candidates with the same name apart (S7-E7). The link opens the full
// evaluation in a new tab, so the popup, the list, and the selection stay (S7-B14). The head stays
// in view while the cards scroll down (design).
function CardHead({ column, href }: { column: ComparisonColumn; href: string }) {
  return (
    <div className={styles.cardHead}>
      <div className={styles.who}>
        <span aria-hidden="true" className={styles.monogram}>
          {initialsOf(column.name)}
        </span>
        <span className={styles.identity}>
          <h3 className={styles.name}>{column.name}</h3>
          <span className={styles.email}>{column.email}</span>
        </span>
      </div>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={openEvaluationLabel(column.name, column.email)}
        className={styles.openLink}
      >
        Open evaluation
        <ExternalLink aria-hidden="true" size={12} />
      </a>
      {column.newerVersion !== null && (
        <span className={styles.newerNote}>
          <RotateCcwClock aria-hidden="true" size={12} className={styles.noteIcon} />
          {newerEvaluationText(column.newerVersion)}
        </span>
      )}
    </div>
  );
}

// The ring already reads "Score N out of 100, fit label", so the visible label is hidden from
// screen readers and the score is read once.
function FitScore({ column }: { column: ComparisonColumn }) {
  return (
    <div className={styles.scoreRow}>
      <ScoreRing score={column.score} fit={column.fitLabel} evaluationId={column.evaluationId} size="small" />
      <div className={styles.scoreSide}>
        <span aria-hidden="true" className={styles.partLabel}>
          <Gauge size={14} className={styles.labelIcon} />
          Fit score
        </span>
        <FitLabel fit={column.fitLabel} />
      </div>
    </div>
  );
}

type PartProps = {
  label: string;
  icon: LucideIcon;
  isIconAccent?: boolean;
  isList?: boolean;
  isLast?: boolean;
  children: ReactNode;
};

function Part({ label, icon: Icon, isIconAccent = false, isList = false, isLast = false, children }: PartProps) {
  const className = [styles.part, isList ? styles.listPart : "", isLast ? styles.lastPart : ""].join(" ");
  return (
    <div className={className}>
      <span className={styles.partLabel}>
        <Icon aria-hidden="true" size={14} className={isIconAccent ? styles.accent : styles.labelIcon} />
        {label}
      </span>
      {children}
    </div>
  );
}

// Years are an AI estimate wherever shown (S7-B6); "Not estimated" when empty (S7-E10).
function Years({ years }: { years: number | null }) {
  if (years === null) return <span className={styles.notEstimated}>{NOT_ESTIMATED}</span>;
  return (
    <span className={styles.years}>
      <span className={styles.yearsValue}>{yearsText(years)}</span>
      <span className={styles.aiTag}>
        <Sparkles aria-hidden="true" size={11} />
        AI estimate
      </span>
    </span>
  );
}

// "No gaps identified" when the list is empty (S7-E9).
function Gaps({ gaps }: { gaps: string[] }) {
  if (gaps.length === 0) {
    return (
      <p className={styles.noGaps}>
        <Check aria-hidden="true" size={14} />
        {NO_GAPS}
      </p>
    );
  }
  return <ItemList items={gaps} marker="gap" />;
}

type Marker = "strength" | "gap" | "focus";

function ItemList({ items, marker }: { items: string[]; marker: Marker }) {
  return (
    <ul className={styles.items}>
      {items.map((item, index) => (
        <li key={index} className={styles.item}>
          <span aria-hidden="true" className={styles.markerBox}>
            <span className={`${styles.marker} ${styles[marker]}`} />
          </span>
          <span className={styles.itemText}>{item}</span>
        </li>
      ))}
    </ul>
  );
}
