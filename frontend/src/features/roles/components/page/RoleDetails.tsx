import Link from "next/link";
import { ArrowLeft, ArrowRight, EyeOff, Globe, History, Pencil, Trash2, Users } from "lucide-react";
import { Button } from "@/components/Button";
import { formatDate } from "@/lib/dates";
import type { RoleDetail } from "../../types";
import { RoleStatusLabel } from "../RoleStatusLabel";
import styles from "./RolePage.module.css";

function countWord(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

type RoleHeaderProps = {
  role: RoleDetail;
  onDelete: () => void;
};

// Back link, title with status, created date, Edit and Delete, and the links to Candidates
// (Spec 4) and History (Spec 6).
export function RoleHeader({ role, onDelete }: RoleHeaderProps) {
  return (
    <div className={styles.header}>
      <Link href="/roles" className={styles.backLink}>
        <ArrowLeft aria-hidden="true" size={16} />
        Roles
      </Link>
      <div className={styles.headRow}>
        <div className={styles.titleBlock}>
          <div className={styles.titleLine}>
            <h1 className={styles.title}>{role.title}</h1>
            <RoleStatusLabel status={role.status} />
          </div>
          <span className={styles.meta}>Created {formatDate(role.createdAt)}</span>
        </div>
        <div className={styles.headActions}>
          <Button variant="secondary" icon={Pencil} href={`/roles/${role.id}/edit`} isSmall>
            Edit
          </Button>
          <Button variant="secondary" icon={Trash2} onClick={onDelete} isSmall>
            Delete
          </Button>
        </div>
      </div>
      <nav aria-label="Role sections" className={styles.sections}>
        <Link href={`/roles/${role.id}/candidates`} className={styles.sectionLink}>
          <Users aria-hidden="true" size={16} className={styles.mutedIcon} />
          Candidates
          {/* "Candidates ({n})": the Spec 2 counter, processing candidates included (S4-B3). */}
          <span className={styles.sectionCount}>({role.candidateCount})</span>
          <ArrowRight aria-hidden="true" size={12} className={styles.mutedIcon} />
        </Link>
        <Link href={`/roles/${role.id}/history`} className={styles.sectionLink}>
          <History aria-hidden="true" size={16} className={styles.mutedIcon} />
          History
          <span className={styles.sectionCount}>{countWord(role.currentVersion, "version", "versions")}</span>
          <ArrowRight aria-hidden="true" size={12} className={styles.mutedIcon} />
        </Link>
      </nav>
    </div>
  );
}

export function DescriptionCard({ description }: { description: string }) {
  return (
    <section aria-labelledby="role-description-heading" className={styles.card}>
      <div className={styles.cardHeadingRow}>
        <h2 id="role-description-heading" className={styles.cardHeading}>
          Description
        </h2>
        <span className={styles.cardNote}>
          <Globe aria-hidden="true" size={16} className={styles.accentIcon} />
          Shown on the application page
        </span>
      </div>
      {/* Plain text, never HTML (S6-AC19); line breaks as typed. */}
      <p className={styles.description}>{description}</p>
    </section>
  );
}

export function CriteriaCard({ role }: { role: RoleDetail }) {
  return (
    <section aria-labelledby="role-criteria-heading" className={styles.card}>
      <div className={styles.cardIntro}>
        <div className={styles.cardHeadingRow}>
          <h2 id="role-criteria-heading" className={styles.cardHeading}>
            Criteria
          </h2>
          <span className={styles.versionTag}>Version {role.currentVersion}</span>
        </div>
        <span className={styles.cardNote}>
          <EyeOff aria-hidden="true" size={16} />
          Never shown to candidates
        </span>
      </div>
      <dl className={styles.criteria}>
        <dt className={styles.term}>Required skills</dt>
        <dd className={styles.chips}>
          <SkillChips skills={role.requiredSkills} isFilled />
        </dd>
        <dt className={styles.term}>Preferred skills</dt>
        <dd className={styles.chips}>
          <SkillChips skills={role.preferredSkills} isFilled={false} />
        </dd>
        <dt className={styles.term}>Minimum experience</dt>
        <dd className={styles.value}>
          {role.minimumYears === null ? "No minimum" : countWord(role.minimumYears, "year", "years")}
        </dd>
        <dt className={styles.term}>Custom criteria</dt>
        <dd className={styles.lastValue}>
          {role.customCriteria.length === 0 ? (
            <span className={styles.none}>None</span>
          ) : (
            <ol className={styles.criteriaList}>
              {role.customCriteria.map((criterion) => (
                <li key={criterion.name} className={styles.criterion}>
                  <span className={styles.criterionName}>{criterion.name}</span>
                  <span className={styles.criterionText}>{criterion.description}</span>
                </li>
              ))}
            </ol>
          )}
        </dd>
      </dl>
    </section>
  );
}

function SkillChips({ skills, isFilled }: { skills: string[]; isFilled: boolean }) {
  if (skills.length === 0) return <span className={styles.none}>None</span>;
  return skills.map((skill) => (
    <span key={skill} className={`${styles.chip} ${isFilled ? styles.chipFilled : ""}`}>
      {skill}
    </span>
  ));
}
