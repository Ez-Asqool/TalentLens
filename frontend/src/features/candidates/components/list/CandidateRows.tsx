import Link from "next/link";
import { formatDate } from "@/lib/dates";
import type { CandidateRow } from "../../types";
import type { ScreenLayout } from "@/lib/useScreenLayout";
import { CandidateStatusLabel } from "../CandidateStatusLabel";
import { FitLabel } from "@/components/FitLabel";
import styles from "./CandidateRows.module.css";
import { yearsText } from "@/lib/countText";

type CandidateRowsProps = {
  rows: CandidateRow[];
  layout: ScreenLayout;
  caption: string;
  // The details address of a row; it carries the list's address so the way back keeps it.
  detailsHref: (candidateId: string) => string;
};

// The rows of one page (S4-B2): a table of separate rounded rows on desktop and tablet (tablet
// folds the date under the name), cards on mobile. The name link covers its whole row, so a click
// anywhere on the row opens the candidate as a normal link would (one link per row, no row
// handler). Names and emails are React text, never HTML (S4-E10).
export function CandidateRows({ rows, layout, caption, detailsHref }: CandidateRowsProps) {
  if (layout === "mobile") {
    return (
      <ul aria-label="Candidates" className={styles.cards}>
        {rows.map((row) => (
          <li key={row.id}>
            <CandidateCard row={row} href={detailsHref(row.id)} />
          </li>
        ))}
      </ul>
    );
  }

  const isDesktop = layout === "desktop";
  return (
    <table className={styles.table}>
      <caption className="visually-hidden">{caption}</caption>
      <thead>
        <tr>
          <th scope="col" className={styles.firstColumn}>
            Candidate
          </th>
          {isDesktop && <th scope="col">Applied</th>}
          <th scope="col">Status</th>
          <th scope="col" className={styles.scoreColumn}>
            Score
          </th>
          <th scope="col" className={styles.fitColumn}>
            Fit
          </th>
          <th scope="col" className={styles.lastColumn}>
            Experience
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id} className={styles.row}>
            <td className={styles.firstColumn}>
              <span className={styles.who}>
                <Link href={detailsHref(row.id)} className={styles.nameLink}>
                  {row.name}
                </Link>
                {/* Above the link's cover, so the email can be selected and copied. */}
                <span className={`${styles.email} ${styles.selectable}`}>{row.email}</span>
                {!isDesktop && <span className={styles.muted}>Applied {formatDate(row.appliedAt)}</span>}
              </span>
            </td>
            {isDesktop && <td className={styles.date}>{formatDate(row.appliedAt)}</td>}
            <td>
              <CandidateStatusLabel status={row.status} />
            </td>
            <td className={styles.scoreColumn}>
              <ScoreValue row={row} />
            </td>
            <td className={styles.fitColumn}>
              <FitValue row={row} />
            </td>
            <td className={styles.lastColumn}>
              <ExperienceValue row={row} isMobile={false} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function CandidateCard({ row, href }: { row: CandidateRow; href: string }) {
  return (
    <Link href={href} className={`tl-press ${styles.card}`}>
      <span className={styles.cardTop}>
        <span className={styles.who}>
          <span className={styles.cardName}>{row.name}</span>
          <span className={styles.email}>{row.email}</span>
          <span className={styles.muted}>Applied {formatDate(row.appliedAt)}</span>
        </span>
        <CandidateStatusLabel status={row.status} />
      </span>
      {row.status === "evaluated" && (
        <span className={styles.cardResult}>
          <span className={styles.cardScore}>
            <span className={styles.cardOverline}>Score</span>
            <ScoreValue row={row} />
          </span>
          <FitValue row={row} />
          <span className={styles.spacer} />
          <ExperienceValue row={row} isMobile />
        </span>
      )}
      {row.status === "processing" && (
        <span className={styles.cardResult}>
          <span className={styles.cardOverline}>Score</span>
          <ScoreValue row={row} />
        </span>
      )}
    </Link>
  );
}

// A dash is decoration; screen readers hear what is missing instead (design copy).
function Missing({ label }: { label: string }) {
  return (
    <>
      <span aria-hidden="true" className={styles.muted}>
        —
      </span>
      <span className="visually-hidden">{label}</span>
    </>
  );
}

function ScoreValue({ row }: { row: CandidateRow }) {
  if (row.status === "processing") {
    return (
      <span role="img" aria-label="Score pending" className={styles.scorePending}>
        <span aria-hidden="true" className="tl-skeleton" />
      </span>
    );
  }
  if (row.score === null) return <Missing label="No score" />;
  return <span className={styles.score}>{row.score}</span>;
}

function FitValue({ row }: { row: CandidateRow }) {
  if (row.fitLabel === null) return <Missing label="No fit label" />;
  return <FitLabel fit={row.fitLabel} />;
}

// Years are an AI estimate wherever shown (S4-B16); "Not estimated" when the AI could not tell
// (S4-E17).
function ExperienceValue({ row, isMobile }: { row: CandidateRow; isMobile: boolean }) {
  if (row.status !== "evaluated") return <Missing label="No estimate" />;
  if (row.estimatedYears === null) {
    return <span className={styles.notEstimated}>{isMobile ? "Years not estimated" : "Not estimated"}</span>;
  }
  return (
    <span className={styles.years}>
      <span className={styles.yearsValue}>{yearsText(row.estimatedYears)}</span>
      <span className={styles.aiTag}>AI estimate</span>
    </span>
  );
}
