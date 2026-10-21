import { ShieldCheck } from "lucide-react";
import { formatDateTime } from "@/lib/dates";
import type { CandidateDetail } from "../../types";
import styles from "./CandidateDetails.module.css";

// Name, email, and date exactly as submitted; there is no way to edit them (S4-B12, S4-AC13).
// The consent record shows the time in the viewer's time zone (NFR-2) and the consent text
// version exactly as stored (S3-AC20).
export function CandidateInfoCard({ candidate }: { candidate: CandidateDetail }) {
  return (
    <aside aria-labelledby="candidate-card-heading" className={styles.infoCard}>
      <h2 id="candidate-card-heading" className={styles.cardHeading}>
        Candidate
      </h2>
      <dl className={styles.infoList}>
        <InfoItem term="Name" value={candidate.name} />
        <InfoItem term="Email" value={candidate.email} />
        <InfoItem term="Applied" value={formatDateTime(candidate.appliedAt)} />
      </dl>
      <div role="group" aria-labelledby="consent-record-heading" className={styles.consent}>
        <span id="consent-record-heading" className={styles.consentHeading}>
          <ShieldCheck aria-hidden="true" size={16} className={styles.accentIcon} />
          Consent record
        </span>
        <dl className={styles.consentList}>
          <div className={styles.consentItem}>
            <dt className={styles.consentTerm}>Consent given</dt>
            <dd className={styles.consentValue}>{formatDateTime(candidate.consentAt)}</dd>
          </div>
          <div className={styles.consentItem}>
            <dt className={styles.consentTerm}>Consent text version</dt>
            <dd className={styles.consentValue}>{candidate.consentTextVersion}</dd>
          </div>
        </dl>
      </div>
    </aside>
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
