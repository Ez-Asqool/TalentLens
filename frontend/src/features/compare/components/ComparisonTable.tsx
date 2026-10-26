import {
  Check,
  CircleMinus,
  CirclePlus,
  ExternalLink,
  History,
  MessageCircleQuestion,
  type LucideIcon,
} from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { FitLabel } from "@/components/FitLabel";
import table from "@/components/CandidateTable.module.css";
import { MAX_SCORE } from "@/lib/constants";
import { yearsText } from "@/lib/countText";
import { formatDateTime } from "@/lib/dates";
import { NOT_ESTIMATED, NO_GAPS, newerEvaluationText, openEvaluationLabel, tableCaption } from "../copy";
import type { ComparisonColumn } from "../types";
import styles from "./Comparison.module.css";

type ComparisonTableProps = {
  columns: ComparisonColumn[];
  versionNumber: number;
  evaluationHref: (candidateId: string, evaluationId: string) => string;
};

// One column per candidate in selection order and one row per part of the evaluation (S7-B6). All
// columns are equal: the same width and the same styles, with no rank, sort, or highlight (S7-B8).
// Every text is React text, never HTML (S7-AC15).
export function ComparisonTable({ columns, versionNumber, evaluationHref }: ComparisonTableProps) {
  // The table's minimum width depends on the number of columns (styles in Comparison.module.css).
  const columnCount = { "--compare-columns": columns.length } as CSSProperties;
  return (
    <table className={styles.table} style={columnCount}>
      <caption className="visually-hidden">{tableCaption(columns.length, versionNumber)}</caption>
      <colgroup>
        <col className={styles.labelColumn} />
        {columns.map((column) => (
          <col key={column.candidateId} />
        ))}
      </colgroup>
      <thead>
        <tr>
          <th scope="col" className={`${styles.rowLabel} ${styles.corner}`}>
            Candidate
          </th>
          {columns.map((column) => (
            <th key={column.candidateId} scope="col" className={styles.candidateHead}>
              <CandidateHead column={column} href={evaluationHref(column.candidateId, column.evaluationId)} />
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        <ComparisonRow label="Fit score" columns={columns} render={(column) => <Score column={column} />} />
        <ComparisonRow
          label="Years of experience"
          columns={columns}
          render={(column) => <Years years={column.estimatedYears} />}
        />
        <ComparisonRow
          label="Evaluated"
          columns={columns}
          render={(column) => <span className={styles.date}>{formatDateTime(column.evaluatedAt)}</span>}
        />
        <ComparisonRow
          label="Summary"
          columns={columns}
          render={(column) => <p className={styles.summary}>{column.summary}</p>}
        />
        <ComparisonRow
          label="Strengths"
          icon={CirclePlus}
          tone="accent"
          columns={columns}
          render={(column) => <ItemList items={column.strengths} tone="accent" />}
        />
        <ComparisonRow
          label="Gaps"
          icon={CircleMinus}
          tone="brass"
          columns={columns}
          render={(column) => <Gaps gaps={column.gaps} />}
        />
        <ComparisonRow
          label="Interview focus areas"
          icon={MessageCircleQuestion}
          tone="muted"
          columns={columns}
          render={(column) => <ItemList items={column.interviewFocus} tone="muted" />}
        />
      </tbody>
    </table>
  );
}

type Tone = "accent" | "brass" | "muted";

type ComparisonRowProps = {
  label: string;
  icon?: LucideIcon;
  tone?: Tone;
  columns: ComparisonColumn[];
  render: (column: ComparisonColumn) => ReactNode;
};

function ComparisonRow({ label, icon: Icon, tone = "muted", columns, render }: ComparisonRowProps) {
  return (
    <tr>
      <th scope="row" className={styles.rowLabel}>
        <span className={styles.rowLabelText}>
          {Icon && <Icon aria-hidden="true" size={12} className={`${styles.labelIcon} ${styles[tone]}`} />}
          {label}
        </span>
      </th>
      {columns.map((column) => (
        <td key={column.candidateId} className={styles.cell}>
          {render(column)}
        </td>
      ))}
    </tr>
  );
}

// Name and email tell two candidates with the same name apart (S7-E7). The link opens the full
// evaluation in a new tab, so the popup, the list, and the selection stay (design review decision).
function CandidateHead({ column, href }: { column: ComparisonColumn; href: string }) {
  return (
    <span className={styles.who}>
      <span className={styles.name}>{column.name}</span>
      <span className={styles.email}>{column.email}</span>
      {column.newerVersion !== null && (
        <span className={styles.newerNote}>
          <History aria-hidden="true" size={12} className={styles.noteIcon} />
          {newerEvaluationText(column.newerVersion)}
        </span>
      )}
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
    </span>
  );
}

function Score({ column }: { column: ComparisonColumn }) {
  return (
    <span className={styles.scoreLine}>
      <span className={styles.score}>
        <span className={styles.scoreValue}>{column.score}</span>
        <span className={styles.scoreMax}>/ {MAX_SCORE}</span>
      </span>
      <FitLabel fit={column.fitLabel} />
    </span>
  );
}

// Years are an AI estimate wherever shown (S7-B6); "Not estimated" when empty (S7-E10).
function Years({ years }: { years: number | null }) {
  if (years === null) return <span className={table.notEstimated}>{NOT_ESTIMATED}</span>;
  return (
    <span className={table.years}>
      <span className={table.yearsValue}>{yearsText(years)}</span>
      <span className={table.aiTag}>AI estimate</span>
    </span>
  );
}

// "No gaps identified" when the list is empty (S7-E9).
function Gaps({ gaps }: { gaps: string[] }) {
  if (gaps.length === 0) {
    return (
      <p className={styles.noGaps}>
        <Check aria-hidden="true" size={16} />
        {NO_GAPS}
      </p>
    );
  }
  return <ItemList items={gaps} tone="brass" />;
}

function ItemList({ items, tone }: { items: string[]; tone: Tone }) {
  return (
    <ul className={styles.items}>
      {items.map((item, index) => (
        <li key={index} className={styles.item}>
          <span aria-hidden="true" className={styles.bulletBox}>
            <span className={`${styles.bullet} ${styles[tone]}`} />
          </span>
          <span className={styles.itemText}>{item}</span>
        </li>
      ))}
    </ul>
  );
}
