import Link from "next/link";
import { ArrowRight, Download, Trash2 } from "lucide-react";
import { Button } from "@/components/Button";
import { formatDate, formatTime } from "@/lib/dates";
import type { CandidateDetail } from "../../types";
import { CandidateStatusLabel } from "../CandidateStatusLabel";
import styles from "./CandidateDetails.module.css";

type DetailsHeaderProps = {
  candidate: CandidateDetail;
  listHref: string;
  // Hidden when the file is missing (S4-B26).
  showDownload: boolean;
  isDownloadBusy: boolean;
  onDownload: () => void;
  onDelete: () => void;
};

// Role title, the way back to the list, the name with its status, the application time in the
// viewer's time zone (NFR-2), Download CV, and Delete candidate.
export function DetailsHeader({ candidate, listHref, showDownload, isDownloadBusy, onDownload, onDelete }: DetailsHeaderProps) {
  return (
    <div className={styles.header}>
      <div className={styles.topLine}>
        <span className={styles.overline}>{candidate.roleTitle}</span>
        <Link href={listHref} className={styles.backLink}>
          Back to candidates
          <ArrowRight aria-hidden="true" size={16} />
        </Link>
      </div>
      <div className={styles.nameLine}>
        <h1 className={styles.title}>{candidate.name}</h1>
        <CandidateStatusLabel status={candidate.status} />
      </div>
      <div className={styles.metaRow}>
        <span className={styles.meta}>
          Applied {formatDate(candidate.appliedAt)} at {formatTime(candidate.appliedAt)}
        </span>
        <div role="group" aria-label="Candidate actions" className={styles.actions}>
          {showDownload && (
            <Button
              variant="primary"
              icon={Download}
              onClick={onDownload}
              isBusy={isDownloadBusy}
              ariaLabel={isDownloadBusy ? "Preparing CV download" : undefined}
              isSmall
              hasTabletTouchTarget
            >
              {isDownloadBusy ? "Preparing…" : "Download CV"}
            </Button>
          )}
          <Button variant="dangerOutline" icon={Trash2} onClick={onDelete} isSmall hasTabletTouchTarget>
            Delete candidate
          </Button>
        </div>
      </div>
    </div>
  );
}
