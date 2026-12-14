"use client";

import Link from "next/link";
import { Briefcase, EyeOff, FileText, Globe, RotateCcwClock, ListChecks, Pencil, Trash2, Users, type LucideIcon } from "lucide-react";
import { useState, type CSSProperties, type ReactNode } from "react";
import { Button } from "@/components/Button";
import { PageHeader } from "@/components/PageHeader";
import { SkillChip, type SkillKind } from "@/components/SkillChip";
import { ROLE_DESCRIPTION_STACKED_LINES } from "@/lib/constants";
import { yearsText } from "@/lib/countText";
import { formatDate } from "@/lib/dates";
import type { CustomCriterion, RoleDetail } from "../../types";
import { RoleStatusLabel } from "../RoleStatusLabel";
import styles from "./RolePageView.module.css";
import { useIsClipped } from "./useIsClipped";

function countWord(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

type RoleHeaderProps = {
  role: RoleDetail;
  onDelete: () => void;
};

// The title-only Page Header (UI-B10, D-73) with status and created date under the h1, and
// Candidates (Spec 4), Edit and Delete beside it. No back link: the shell replaces it (UI-B6).
export function RoleHeader({ role, onDelete }: RoleHeaderProps) {
  return (
    <PageHeader
      title={role.title}
      meta={
        <>
          <RoleStatusLabel status={role.status} />
          <span className={styles.meta}>Created {formatDate(role.createdAt)}</span>
        </>
      }
      actions={
        <div className={styles.headerActions}>
          <Button variant="primary" icon={Users} href={`/roles/${role.id}/candidates`} isSmall>
            {/* The Spec 2 counter, processing candidates included (S2-B16, S4-B3). */}
            Candidates <span className={styles.candidatesCount}>{role.candidateCount}</span>
          </Button>
          <Button variant="secondary" icon={Pencil} href={`/roles/${role.id}/edit`} isSmall>
            Edit
          </Button>
          <span className={styles.deleteAction}>
            <Button variant="secondary" icon={Trash2} onClick={onDelete} isIconOnly title="Delete role">
              Delete role
            </Button>
          </span>
        </div>
      }
    />
  );
}

type CardHeadingProps = {
  id: string;
  icon: LucideIcon;
  tileClass: string;
  title: string;
  // Badges after the title, and lines under it.
  badge?: ReactNode;
  below?: ReactNode;
};

function CardHeading({ id, icon: Icon, tileClass, title, badge, below }: CardHeadingProps) {
  return (
    <div className={styles.cardHead}>
      <span className={`${styles.tile} ${tileClass}`}>
        <Icon aria-hidden="true" size={20} />
      </span>
      <div className={styles.headingStack}>
        <div className={styles.headingLine}>
          <h2 id={id} className={styles.cardHeading}>
            {title}
          </h2>
          {badge}
        </div>
        {below}
      </div>
    </div>
  );
}

// The visible word is short; the full phrase is the tooltip and is read after the word.
function VisibilityBadge({ icon: Icon, word, phrase }: { icon: LucideIcon; word: string; phrase: string }) {
  return (
    <span title={phrase} className={styles.badge}>
      <Icon aria-hidden="true" size={14} className={styles.badgeIcon} />
      {word}
      <span className="visually-hidden">: {phrase}</span>
    </span>
  );
}

const DESCRIPTION_HEADING_ID = "role-description-heading";
const DESCRIPTION_TEXT_ID = "role-description-text";
const CRITERIA_HEADING_ID = "role-criteria-heading";

// The description is public (S2-B13). Collapsed, the card is as tall as the Public link card
// beside it, or ROLE_DESCRIPTION_STACKED_LINES lines when the cards are stacked; "Show more"
// appears only when the text is cut off (UI-B14, D-89). The text is clipped, never hidden, so a
// screen reader reads all of it.
export function DescriptionCard({ description, className }: { description: string; className: string }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const { regionRef, isClipped } = useIsClipped<HTMLDivElement>(description, !isExpanded);
  const clampClass = isExpanded ? "" : styles.descriptionClamp;

  return (
    <section aria-labelledby={DESCRIPTION_HEADING_ID} className={`${styles.card} ${className}`}>
      <CardHeading
        id={DESCRIPTION_HEADING_ID}
        icon={FileText}
        tileClass={styles.tileAccent}
        title="Description"
        badge={<VisibilityBadge icon={Globe} word="Public" phrase="Shown on the application page" />}
      />
      <div
        ref={regionRef}
        id={DESCRIPTION_TEXT_ID}
        className={clampClass}
        data-clipped={!isExpanded && isClipped ? "" : undefined}
        style={{ "--description-lines": ROLE_DESCRIPTION_STACKED_LINES } as CSSProperties}
      >
        {/* Plain text, never HTML (S6-AC19); line breaks as typed. */}
        <p className={styles.description}>{description}</p>
      </div>
      {isClipped && (
        <span className={styles.descriptionToggle}>
          <Button
            variant="text"
            onClick={() => setIsExpanded((expanded) => !expanded)}
            ariaExpanded={isExpanded}
            ariaControls={DESCRIPTION_TEXT_ID}
            isSmall
          >
            {isExpanded ? "Show less" : "Show more"}
          </Button>
        </span>
      )}
    </section>
  );
}

// The current criteria and their version (Spec 2 Output), never shown to candidates (S2-B13),
// with the link to History (S6-AC1).
export function CriteriaCard({ role, className }: { role: RoleDetail; className: string }) {
  return (
    <section aria-labelledby={CRITERIA_HEADING_ID} className={`${styles.card} ${styles.criteriaCard} ${className}`}>
      <div className={styles.criteriaHead}>
        <CardHeading
          id={CRITERIA_HEADING_ID}
          icon={ListChecks}
          tileClass={styles.tileBrass}
          title="Criteria"
          badge={<VisibilityBadge icon={EyeOff} word="Private" phrase="Never shown to candidates" />}
          below={<span className={styles.smallMuted}>Version {role.currentVersion}</span>}
        />
        <Link href={`/roles/${role.id}/history`} className={styles.historyLink}>
          <RotateCcwClock aria-hidden="true" size={16} />
          History <span className={styles.historyCount}>{countWord(role.currentVersion, "version", "versions")}</span>
        </Link>
      </div>
      <SkillGroup heading="Required skills" skills={role.requiredSkills} kind="required" />
      <SkillGroup heading="Preferred skills" skills={role.preferredSkills} kind="preferred" />
      <div className={styles.experience}>
        <h3 className={`${styles.groupHeading} ${styles.experienceHeading}`}>
          <Briefcase aria-hidden="true" size={16} className={styles.badgeIcon} />
          Minimum experience
        </h3>
        <span className={styles.experienceValue}>
          {role.minimumYears === null ? "No minimum" : yearsText(role.minimumYears)}
        </span>
      </div>
      <CustomCriteriaGroup criteria={role.customCriteria} />
    </section>
  );
}

function SkillGroup({ heading, skills, kind }: { heading: string; skills: string[]; kind: SkillKind }) {
  return (
    <div className={styles.criteriaGroup}>
      <h3 className={styles.groupHeading}>{heading}</h3>
      {skills.length === 0 ? (
        <p className={styles.none}>None</p>
      ) : (
        <ul className={styles.chips}>
          {skills.map((skill) => (
            <li key={skill}>
              <SkillChip skill={skill} kind={kind} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CustomCriteriaGroup({ criteria }: { criteria: CustomCriterion[] }) {
  return (
    <div className={styles.criteriaGroup}>
      <h3 className={styles.groupHeading}>Custom criteria</h3>
      {criteria.length === 0 ? (
        <p className={styles.none}>None</p>
      ) : (
        <ol className={styles.customList}>
          {criteria.map((criterion, index) => (
            <li key={criterion.name} className={styles.criterion}>
              {/* The list is an <ol>, so screen readers already say the number. */}
              <span aria-hidden="true" className={styles.criterionNumber}>
                {index + 1}
              </span>
              <span className={styles.criterionText}>
                <span className={styles.criterionName}>{criterion.name}</span>
                <span className={styles.criterionDescription}>{criterion.description}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
