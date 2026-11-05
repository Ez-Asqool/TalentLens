import { ShieldCheck } from "lucide-react";
import { useId } from "react";
import { formatDateTime } from "@/lib/dates";
import type { CandidateDetail } from "../../types";
import styles from "./CandidateDetails.module.css";

// The Candidate tab (S4-B31, S4-AC46): name, email, and date exactly as submitted, with no way to
// edit them (S4-B12, S4-AC13), and the consent record: the time in the viewer's time zone (NFR-2)
// and the consent text version exactly as stored (S3-AC20). Two cards of equal height from 600px,
// stacked below (design frame K1).
export function CandidateTab({ candidate }: { candidate: CandidateDetail }) {
  const consentHeadingId = useId();
  return (
    <div className={styles.candidateTab}>
      <section aria-label="Candidate details" className={styles.tabCard}>
        <h2 className={styles.cardHeading}>Details</h2>
        <dl className={styles.infoList}>
          <InfoItem term="Name" value={candidate.name} />
          <InfoItem term="Email" value={candidate.email} />
          <InfoItem term="Applied" value={formatDateTime(candidate.appliedAt)} />
        </dl>
      </section>
      <section role="group" aria-labelledby={consentHeadingId} className={styles.tabCard}>
        <h2 id={consentHeadingId} className={styles.cardHeading}>
          <ShieldCheck aria-hidden="true" size={18} className={styles.successIcon} />
          Consent record
        </h2>
        <dl className={styles.infoList}>
          <div className={styles.consentItem}>
            <dt className={styles.consentTerm}>Consent given</dt>
            <dd className={styles.consentValue}>{formatDateTime(candidate.consentAt)}</dd>
          </div>
          <div className={styles.consentItem}>
            <dt className={styles.consentTerm}>Consent text version</dt>
            <dd className={styles.consentValue}>{candidate.consentTextVersion}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}

function InfoItem({ term, value }: { term: string; value: string }) {
  return (
    <div className={styles.infoItem}>
      <dt className={styles.infoTerm}>{term}</dt>
      <dd className={styles.infoValue}>{value}</dd>
    </div>
  );
}
