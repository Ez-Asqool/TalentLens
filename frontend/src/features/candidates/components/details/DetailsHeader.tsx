import Link from "next/link";
import { ArrowLeft, Download, Trash2, User } from "lucide-react";
import { Button } from "@/components/Button";
import { FIT_ICONS, FIT_WORDS, type FitLabelCode } from "@/components/FitLabel";
import { PageHeader } from "@/components/PageHeader";
import { formatDate, formatTime } from "@/lib/dates";
import type { CandidateDetail } from "../../types";
import { CandidateStatusLabel } from "../CandidateStatusLabel";
import styles from "./CandidateDetails.module.css";

type DetailsHeaderProps = {
  candidate: CandidateDetail;
  listHref: string;
  // The score chip is shown on every tab but Evaluation, which shows the ring (design).
  showsScore: boolean;
  // Hidden when the file is missing (S4-B26).
  showDownload: boolean;
  isDownloadBusy: boolean;
  onDownload: () => void;
  onDelete: () => void;
};

// The first letters of the first and last words of the name; empty when the name has no letter.
function initialsOf(name: string): string {
  const letters = name
    .split(/\s+/)
    .map((word) => /\p{L}/u.exec(word)?.[0] ?? "")
    .filter((letter) => letter !== "");
  if (letters.length === 0) return "";
  return (letters.length > 1 ? letters[0] + letters[letters.length - 1] : letters[0]).toUpperCase();
}

// "Back to candidates" with the list's filters, sort, and page (S4-B34, UI-B6), then the initials
// tile beside the Page Header: the role title as the context line, the name as the page's one h1
// (UI-B10, D-73), and under it the status, the score chip, and the application time in the viewer's
// time zone (NFR-2). Download CV and Delete candidate on the right (under it on a phone).
export function DetailsHeader({
  candidate,
  listHref,
  showsScore,
  showDownload,
  isDownloadBusy,
  onDownload,
  onDelete,
}: DetailsHeaderProps) {
  const initials = initialsOf(candidate.name);
  return (
    <div className={styles.header}>
      <Link href={listHref} className={styles.backLink}>
        <ArrowLeft aria-hidden="true" size={16} />
        Back to candidates
      </Link>
      <div className={styles.headerRow}>
        <div className={styles.identity}>
          <span aria-hidden="true" className={styles.initialsTile}>
            {initials || <User size={24} />}
          </span>
          <PageHeader
            title={candidate.name}
            context={candidate.roleTitle}
            meta={
              <>
                <CandidateStatusLabel status={candidate.status} />
                {showsScore && candidate.evaluation && <ScoreChip score={candidate.evaluation.score} fit={candidate.evaluation.fitLabel} />}
                <span className={styles.applied}>
                  Applied {formatDate(candidate.appliedAt)} at {formatTime(candidate.appliedAt)}
                </span>
              </>
            }
          />
        </div>
        <div role="group" aria-label="Candidate actions" className={styles.actions}>
          {showDownload && (
            <Button
              variant="primary"
              icon={Download}
              onClick={onDownload}
              isBusy={isDownloadBusy}
              ariaLabel={isDownloadBusy ? "Preparing CV download" : undefined}
              hasTabletTouchTarget
            >
              {isDownloadBusy ? "Preparing…" : "Download CV"}
            </Button>
          )}
          {/* As Delete role on the role page: round, icon only, named, with a pointer tooltip. */}
          <Button variant="secondary" icon={Trash2} onClick={onDelete} isIconOnly title="Delete candidate">
            Delete candidate
          </Button>
        </div>
      </div>
    </div>
  );
}

// The latest score and fit label, for the tabs that do not show the ring (design).
function ScoreChip({ score, fit }: { score: number; fit: FitLabelCode }) {
  const Icon = FIT_ICONS[fit];
  return (
    <span className={`${styles.scoreChip} ${styles[`fit_${fit}`]}`}>
      <Icon aria-hidden="true" size={14} />
      {score} · {FIT_WORDS[fit]}
    </span>
  );
}
