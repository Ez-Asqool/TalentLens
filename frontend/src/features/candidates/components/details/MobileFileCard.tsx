import { CircleAlert, ExternalLink, FileText, FileX } from "lucide-react";
import { Button } from "@/components/Button";
import type { FileAvailability } from "../../useCvFile";
import { ExtractedText } from "./ExtractedText";
import styles from "./CandidateDetails.module.css";

type MobileFileCardProps = {
  fileName: string;
  cvText: string;
  availability: FileAvailability;
  isOpenBusy: boolean;
  onOpenPdf: () => void;
};

const FILE_NAME_ID = "mobile-cv-file";
const TEXT_HEADING_ID = "mobile-cv-text";

// Mobile has no embedded viewer (S4-B25, S4-AC36): a file card with "Open PDF", which opens the
// file as "Open in new tab" does, then the extracted text. A missing file shows its message in
// place of the button (S4-B26), said politely once when it appears, not as an alert (CR-2). The
// card shows "PDF" only: no page count or size (owner brief).
export function MobileFileCard({ fileName, cvText, availability, isOpenBusy, onOpenPdf }: MobileFileCardProps) {
  const isUnavailable = availability === "unavailable";
  const Icon = isUnavailable ? FileX : FileText;
  return (
    <>
      <section aria-labelledby={FILE_NAME_ID} className={styles.fileCard}>
        <div className={styles.fileRow}>
          <span className={`${styles.fileIcon} ${isUnavailable ? styles.fileIconError : ""}`}>
            <Icon aria-hidden="true" size={24} />
          </span>
          <span className={styles.fileText}>
            <span id={FILE_NAME_ID} className={styles.fileCardName}>
              {fileName}
            </span>
            <span className={styles.fileMeta}>{isUnavailable ? "PDF · not available" : "PDF"}</span>
          </span>
        </div>
        {isUnavailable ? (
          <p role="status" className={styles.inlineAlert}>
            <span className={styles.alertIconBox}>
              <CircleAlert aria-hidden="true" size={16} />
            </span>
            <span>
              <strong className={styles.strong}>File unavailable.</strong> The CV file can’t be shown or downloaded right
              now. The extracted text below is still available.
            </span>
          </p>
        ) : (
          <Button variant="accentOutline" icon={ExternalLink} onClick={onOpenPdf} isBusy={isOpenBusy} isFullWidth>
            Open PDF
          </Button>
        )}
      </section>
      <section aria-labelledby={TEXT_HEADING_ID} className={styles.mobileTextCard}>
        <div className={styles.mobileTextHead}>
          <h2 id={TEXT_HEADING_ID} className={styles.cardHeading}>
            Extracted text
          </h2>
          <span className={styles.smallMuted}>The plain text the AI read from the PDF. Layout is not kept.</span>
        </div>
        <ExtractedText text={cvText} label="Extracted CV text" isTall={false} />
      </section>
    </>
  );
}
