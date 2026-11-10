"use client";

import {
  Award,
  Briefcase,
  CalendarClock,
  Check,
  ChevronDown,
  CircleCheck,
  CircleMinus,
  CirclePlus,
  CircleQuestionMark,
  CircleX,
  ExternalLink,
  List,
  MessageCircleQuestionMark,
  RotateCcwClock,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { FitLabel } from "@/components/FitLabel";
import { ScoreRing } from "@/components/ScoreRing";
import { COMPARE_STRENGTHS_VISIBLE } from "@/lib/constants";
import { formatDateTime } from "@/lib/dates";
import {
  NO_GAPS,
  NO_INTERVIEW_FOCUS,
  NO_STRENGTHS,
  NO_SUMMARY,
  SHOW_FEWER,
  TOP_MATCH,
  candidateLabel,
  detailsButtonLabel,
  detailsButtonText,
  experienceText,
  newerEvaluationText,
  openEvaluationLabel,
  rankText,
  showAllText,
  type ExperienceStatus,
} from "../copy";
import { gapParts } from "../gapParts";
import type { RankedColumn } from "../ordering";
import type { ComparisonColumn } from "../types";
import styles from "./Comparison.module.css";

// The ids a card's parts are found by: the strip scrolls to the card and focuses its name (S7-B23).
export function cardElementId(idPrefix: string, candidateId: string): string {
  return `${idPrefix}-card-${candidateId}`;
}

export function cardNameId(idPrefix: string, candidateId: string): string {
  return `${idPrefix}-name-${candidateId}`;
}

// The row-label column of the desktop grid, in the rows' order (S7-B19).
const ROW_LABELS: { label: string; icon: LucideIcon }[] = [
  { label: "Experience", icon: Briefcase },
  { label: "Gaps", icon: CircleMinus },
  { label: "Strengths", icon: CirclePlus },
  { label: "Details", icon: List },
];

type ComparisonCardsProps = {
  // The cards in score order (S7-B21).
  rankedColumns: RankedColumn[];
  // The version's minimum years, null when it has none (S7-B22).
  minimumYears: number | null;
  idPrefix: string;
  evaluationHref: (candidateId: string, evaluationId: string) => string;
};

// One card per candidate on one shared row grid with a sticky row-label column on desktop, so the
// same part of every card lines up; on tablet and phone the cards stack, each with its own labels
// (S7-B12, S7-B19). Every text is React text, never HTML (S7-AC15).
export function ComparisonCards({ rankedColumns, minimumYears, idPrefix, evaluationHref }: ComparisonCardsProps) {
  const columns = rankedColumns.map((ranked) => ranked.column);
  return (
    <div className={styles.cards}>
      <RowLabels />
      {rankedColumns.map((ranked, index) => (
        <CandidateCard
          key={ranked.column.candidateId}
          ranked={ranked}
          count={rankedColumns.length}
          staggerIndex={index}
          label={candidateLabel(ranked.column, columns)}
          minimumYears={minimumYears}
          idPrefix={idPrefix}
          href={evaluationHref(ranked.column.candidateId, ranked.column.evaluationId)}
        />
      ))}
    </div>
  );
}

// Hidden from screen readers: every row names itself inside the card.
function RowLabels() {
  return (
    <div aria-hidden="true" className={styles.rowLabels}>
      <span className={styles.rowLabelsCorner} />
      {ROW_LABELS.map(({ label, icon: Icon }) => (
        <span key={label} className={styles.rowLabelCell}>
          <Icon size={14} className={styles.labelIcon} />
          {label}
        </span>
      ))}
    </div>
  );
}

type CandidateCardProps = {
  ranked: RankedColumn;
  count: number;
  staggerIndex: number;
  label: string;
  minimumYears: number | null;
  idPrefix: string;
  href: string;
};

// The top cards have the accent edge and the badge; the badge is hidden from screen readers,
// because the description says "top match" (S7-B19, S7-B21).
function CandidateCard({ ranked, count, staggerIndex, label, minimumYears, idPrefix, href }: CandidateCardProps) {
  const { column, rank, isTopMatch } = ranked;
  const descriptionId = `${cardElementId(idPrefix, column.candidateId)}-rank`;
  return (
    <article
      id={cardElementId(idPrefix, column.candidateId)}
      role="group"
      aria-label={label}
      aria-describedby={descriptionId}
      className={`${styles.card} ${isTopMatch ? styles.topMatch : ""}`}
    >
      {isTopMatch && (
        <span aria-hidden="true" className={styles.topBadge}>
          <Award size={12} />
          {TOP_MATCH}
        </span>
      )}
      <span id={descriptionId} className="visually-hidden">
        {rankText(rank, count, isTopMatch)}
      </span>
      <CardHead column={column} nameId={cardNameId(idPrefix, column.candidateId)} staggerIndex={staggerIndex} href={href} />
      <Row label="Experience">
        <Experience years={column.estimatedYears} minimumYears={minimumYears} />
      </Row>
      <Row label="Gaps">
        <Gaps gaps={column.gaps} />
      </Row>
      <Row label="Strengths">
        <Strengths strengths={column.strengths} listId={`${cardElementId(idPrefix, column.candidateId)}-strengths`} />
      </Row>
      <Details column={column} label={label} panelId={`${cardElementId(idPrefix, column.candidateId)}-details`} />
    </article>
  );
}

// A long email wraps before the "@", so the address never splits mid-word (Day 21).
function EmailWithBreak({ email }: { email: string }) {
  const at = email.lastIndexOf("@");
  if (at <= 0) return email;
  return (
    <>
      {email.slice(0, at)}
      <wbr />
      {email.slice(at)}
    </>
  );
}

type CardHeadProps ={ column: ComparisonColumn; nameId: string; staggerIndex: number; href: string };

// The ring, the name, and the email sit at the same place in every card (S7-B19). The ring plays
// on every open, one column after the other (S7-B24). The name can take focus for the strip
// (S7-B23). The link opens the full evaluation in a new tab (S7-B14).
function CardHead({ column, nameId, staggerIndex, href }: CardHeadProps) {
  return (
    <div className={styles.cardHead}>
      <div className={styles.who}>
        <ScoreRing
          score={column.score}
          fit={column.fitLabel}
          evaluationId={column.evaluationId}
          size="small"
          replay
          staggerIndex={staggerIndex}
        />
        <span className={styles.identity}>
          <h3 id={nameId} tabIndex={-1} className={styles.name}>
            {column.name}
          </h3>
          <span className={styles.email}>
            <EmailWithBreak email={column.email} />
          </span>
        </span>
      </div>
      <div className={styles.headActions}>
        <FitLabel fit={column.fitLabel} />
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
      </div>
      {column.newerVersion !== null && (
        <span className={styles.newerNote}>
          <RotateCcwClock aria-hidden="true" size={12} className={styles.noteIcon} />
          {newerEvaluationText(column.newerVersion)}
        </span>
      )}
    </div>
  );
}

// The label is shown inside the card on tablet and phone; on desktop the row-label column shows it.
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.row}>
      <span aria-hidden="true" className={styles.rowLabel}>
        {label}
      </span>
      <div className={styles.rowBody}>{children}</div>
    </div>
  );
}

const EXPERIENCE_ICONS: Record<ExperienceStatus, LucideIcon | null> = {
  met: CircleCheck,
  notMet: CircleX,
  notEstimated: CircleQuestionMark,
  noMinimum: null,
};

// The estimate against the version's minimum (S7-B22): the icon and the text differ by state, so
// the state never rests on colour alone (NFR-24). Screen readers hear one sentence.
function Experience({ years, minimumYears }: { years: number | null; minimumYears: number | null }) {
  const text = experienceText(years, minimumYears);
  const Icon = EXPERIENCE_ICONS[text.status];
  return (
    <div className={styles.experience}>
      <span className="visually-hidden">{text.spoken}</span>
      {Icon && <Icon aria-hidden="true" size={16} className={`${styles.experienceIcon} ${styles[text.status]}`} />}
      <span aria-hidden="true" className={styles.experienceText}>
        <span className={years === null ? styles.notEstimated : styles.experienceValue}>{text.value}</span>
        <span className={styles.experienceMinimum}>{text.minimum}</span>
      </span>
      {years !== null && (
        <span aria-hidden="true" className={styles.aiTag}>
          <Sparkles size={11} />
          AI estimate
        </span>
      )}
    </div>
  );
}

// A short subject becomes a chip with the rest below it; the hidden ": " lets screen readers read
// the gap whole (S7-B22). "No gaps identified" when the list is empty (S7-E9).
function Gaps({ gaps }: { gaps: string[] }) {
  if (gaps.length === 0) {
    return (
      <p className={styles.emptyText}>
        <Check aria-hidden="true" size={14} />
        {NO_GAPS}
      </p>
    );
  }
  return (
    <ul aria-label="Gaps" className={styles.gaps}>
      {gaps.map((gap, index) => {
        const { subject, detail } = gapParts(gap);
        return (
          <li key={index} className={styles.gap}>
            {subject === null ? (
              <span className={styles.item}>
                <Marker kind="gapMarker" />
                <span className={styles.itemText}>{detail}</span>
              </span>
            ) : (
              <>
                <span className={styles.subjectChip}>
                  {subject}
                  <span className="visually-hidden">: </span>
                </span>
                <span className={styles.gapDetail}>{detail}</span>
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// The first COMPARE_STRENGTHS_VISIBLE strengths, then "Show all N" and "Show fewer" (S7-B22).
function Strengths({ strengths, listId }: { strengths: string[]; listId: string }) {
  const [isShowingAll, setIsShowingAll] = useState(false);
  if (strengths.length === 0) return <p className={styles.emptyText}>{NO_STRENGTHS}</p>;
  const hasMore = strengths.length > COMPARE_STRENGTHS_VISIBLE;
  const shown = isShowingAll ? strengths : strengths.slice(0, COMPARE_STRENGTHS_VISIBLE);
  return (
    <div className={styles.strengths}>
      <ItemList id={listId} label="Strengths" items={shown} marker="strengthMarker" />
      {hasMore && (
        <button
          type="button"
          aria-expanded={isShowingAll}
          aria-controls={listId}
          onClick={() => setIsShowingAll((current) => !current)}
          className={styles.moreButton}
        >
          {isShowingAll ? SHOW_FEWER : showAllText(strengths.length)}
          <ChevronDown aria-hidden="true" size={14} className={`${styles.chevron} ${isShowingAll ? styles.chevronOpen : ""}`} />
        </button>
      )}
    </div>
  );
}

type DetailsProps = { column: ComparisonColumn; label: string; panelId: string };

// Closed by default, one per card (S7-B22). The panel's height opens as grid-template-rows, a
// named motion exception (NFR-28) that reduced motion makes instant (tokens.css); closed, it is
// hidden from screen readers and from Tab by its visibility.
function Details({ column, label, panelId }: DetailsProps) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className={styles.details}>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        aria-label={detailsButtonLabel(isOpen, label)}
        onClick={() => setIsOpen((current) => !current)}
        className={styles.detailsButton}
      >
        {detailsButtonText(isOpen)}
        <ChevronDown aria-hidden="true" size={16} className={`${styles.chevron} ${isOpen ? styles.chevronOpen : ""}`} />
      </button>
      <div id={panelId} data-open={isOpen || undefined} className={styles.detailsPanel}>
        <div className={styles.detailsClip}>
          <div className={styles.detailsBody}>
            <DetailsPart title="Summary" icon={Sparkles} isIconAccent>
              {column.summary === "" ? (
                <p className={styles.emptyText}>{NO_SUMMARY}</p>
              ) : (
                <p className={styles.summary}>{column.summary}</p>
              )}
            </DetailsPart>
            <DetailsPart title="Interview focus areas" icon={MessageCircleQuestionMark}>
              {column.interviewFocus.length === 0 ? (
                <p className={styles.emptyText}>{NO_INTERVIEW_FOCUS}</p>
              ) : (
                <ItemList items={column.interviewFocus} marker="focusMarker" />
              )}
            </DetailsPart>
            <DetailsPart title="Evaluated" icon={CalendarClock}>
              <p className={styles.date}>{formatDateTime(column.evaluatedAt)}</p>
            </DetailsPart>
          </div>
        </div>
      </div>
    </div>
  );
}

type DetailsPartProps = { title: string; icon: LucideIcon; isIconAccent?: boolean; children: ReactNode };

function DetailsPart({ title, icon: Icon, isIconAccent = false, children }: DetailsPartProps) {
  return (
    <div className={styles.detailsPart}>
      <h4 className={styles.detailsTitle}>
        <Icon aria-hidden="true" size={14} className={isIconAccent ? styles.accent : styles.labelIcon} />
        {title}
      </h4>
      {children}
    </div>
  );
}

type MarkerKind = "strengthMarker" | "gapMarker" | "focusMarker";

// The markers differ by shape as well as colour (NFR-24).
function Marker({ kind }: { kind: MarkerKind }) {
  return (
    <span aria-hidden="true" className={styles.markerBox}>
      <span className={`${styles.marker} ${styles[kind]}`} />
    </span>
  );
}

type ItemListProps = { id?: string; label?: string; items: string[]; marker: MarkerKind };

function ItemList({ id, label, items, marker }: ItemListProps) {
  return (
    <ul id={id} aria-label={label} className={styles.items}>
      {items.map((item, index) => (
        <li key={index} className={styles.item}>
          <Marker kind={marker} />
          <span className={styles.itemText}>{item}</span>
        </li>
      ))}
    </ul>
  );
}
