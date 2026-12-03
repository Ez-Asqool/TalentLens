import { RotateCcwClock } from "lucide-react";
import Link from "next/link";
import { FitLabel } from "@/components/FitLabel";
import table from "@/components/CandidateTable.module.css";
import { yearsText } from "@/lib/countText";
import { formatDateTime } from "@/lib/dates";
import type { ScreenLayout } from "@/lib/useScreenLayout";
import { evaluationHref } from "../../addresses";
import type { VersionCandidateRow } from "../../types";
import styles from "./VersionDetails.module.css";

type VersionCandidateRowsProps = {
  roleId: string;
  rows: VersionCandidateRow[];
  layout: ScreenLayout;
  caption: string;
  // The candidates ticked for comparison (S7-B1); a ticked row is tinted (design).
  selected: ReadonlySet<string>;
  onToggle: (row: VersionCandidateRow) => void;
};

// One page of a version's candidates (S6-B5, S6-B6, S6-B10): a table on desktop and tablet (tablet
// folds the evaluation date under the email), cards on mobile. The name opens that version's
// evaluation of the candidate. Names and emails are React text, never HTML (S6-AC19).
export function VersionCandidateRows({ roleId, rows, layout, caption, selected, onToggle }: VersionCandidateRowsProps) {
  if (layout === "mobile") {
    return (
      <ul aria-label="Candidates evaluated with this version" className={table.cards}>
        {rows.map((row) => (
          <li
            key={row.candidateId}
            className={`${styles.candidateCard} ${selected.has(row.candidateId) ? styles.selectedCard : ""}`}
          >
            <SelectBox row={row} isChecked={selected.has(row.candidateId)} onToggle={onToggle} />
            <div className={styles.cardBody}>
              <div className={table.who}>
                <Link href={evaluationHref(roleId, row.candidateId, row.evaluationId)} className={styles.cardNameLink}>
                  {row.name}
                </Link>
                <span className={table.email}>{row.email}</span>
                <span className={table.muted}>Evaluated {formatDateTime(row.evaluatedAt)}</span>
                <NewerNote row={row} />
              </div>
              <div className={table.cardResult}>
                <span className={table.cardScore}>
                  <span className={table.cardOverline}>Score</span>
                  <span className={table.score}>{row.score}</span>
                </span>
                <FitLabel fit={row.fitLabel} />
                <span className={table.spacer} />
                <Experience years={row.estimatedYears} isMobile />
              </div>
            </div>
          </li>
        ))}
      </ul>
    );
  }

  const isDesktop = layout === "desktop";
  return (
    <table className={table.table}>
      <caption className="visually-hidden">{caption}</caption>
      <thead>
        <tr>
          <th scope="col" className={styles.selectColumn}>
            <span className="visually-hidden">Select for comparison</span>
          </th>
          <th scope="col" className={styles.candidateColumn}>
            Candidate
          </th>
          <th scope="col" className={table.scoreColumn}>
            Score
          </th>
          <th scope="col" className={table.fitColumn}>
            Fit
          </th>
          <th scope="col" className={isDesktop ? undefined : table.lastColumn}>
            Experience
          </th>
          {isDesktop && (
            <th scope="col" className={table.lastColumn}>
              Evaluated
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.candidateId} className={selected.has(row.candidateId) ? styles.selectedRow : undefined}>
            <td className={styles.selectColumn}>
              <SelectBox row={row} isChecked={selected.has(row.candidateId)} onToggle={onToggle} />
            </td>
            <td className={styles.candidateColumn}>
              <span className={table.who}>
                <Link href={evaluationHref(roleId, row.candidateId, row.evaluationId)} className={table.nameLink}>
                  {row.name}
                </Link>
                <span className={table.email}>{row.email}</span>
                {!isDesktop && <span className={table.muted}>Evaluated {formatDateTime(row.evaluatedAt)}</span>}
                <NewerNote row={row} />
              </span>
            </td>
            <td className={table.scoreColumn}>
              <span className={table.score}>{row.score}</span>
            </td>
            <td className={table.fitColumn}>
              <FitLabel fit={row.fitLabel} />
            </td>
            <td className={isDesktop ? undefined : table.lastColumn}>
              <Experience years={row.estimatedYears} isMobile={false} />
            </td>
            {isDesktop && <td className={`${table.date} ${table.lastColumn}`}>{formatDateTime(row.evaluatedAt)}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

type SelectBoxProps = {
  row: VersionCandidateRow;
  isChecked: boolean;
  onToggle: (row: VersionCandidateRow) => void;
};

// The selection checkbox of S6-B10 and S7-B1. A tick beyond the limit is refused by the selection,
// so the box stays as it was (S7-B3).
function SelectBox({ row, isChecked, onToggle }: SelectBoxProps) {
  return (
    <label className={styles.selectHit}>
      <input
        type="checkbox"
        checked={isChecked}
        onChange={() => onToggle(row)}
        aria-label={`Select ${row.name} for comparison`}
        className={styles.checkbox}
      />
    </label>
  );
}

// "Newer evaluation exists (version N)" when the candidate's overall latest evaluation used a
// newer version (S6-B6).
function NewerNote({ row }: { row: VersionCandidateRow }) {
  if (row.newerVersion === null) return null;
  return (
    <span className={styles.newerNote}>
      <RotateCcwClock aria-hidden="true" size={12} className={styles.newerIcon} />
      Newer evaluation exists (version {row.newerVersion})
    </span>
  );
}

// Years are an AI estimate wherever shown (S4-B16); "Not estimated" when the AI could not tell.
function Experience({ years, isMobile }: { years: number | null; isMobile: boolean }) {
  if (years === null) {
    return <span className={table.notEstimated}>{isMobile ? "Years not estimated" : "Not estimated"}</span>;
  }
  return (
    <span className={table.years}>
      <span className={table.yearsValue}>{yearsText(years)}</span>
      <span className={table.aiTag}>AI estimate</span>
    </span>
  );
}
