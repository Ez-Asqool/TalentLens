import { yearsText } from "@/lib/countText";
import styles from "./CriteriaList.module.css";

export type CustomCriterion = {
  name: string;
  description: string;
};

export type Criteria = {
  requiredSkills: string[];
  preferredSkills: string[];
  minimumYears: number | null;
  customCriteria: CustomCriterion[];
};

// The criteria of a version, read only, on Version details (S6-B2). The role page no longer uses
// it since its Day 18 rebuild. Each term and its value form one group (a div inside the dl, valid
// HTML), label above value: Required and Preferred skills side by side from 960px, then Minimum
// experience and Custom criteria full width (product owner decision, replacing the design's label
// column). The reading order is the visual order. Every text is a React text node, never HTML
// (S6-AC19).
export function CriteriaList({ criteria }: { criteria: Criteria }) {
  return (
    <dl className={styles.criteria}>
      <div className={styles.group}>
        <dt className={styles.term}>Required skills</dt>
        <dd className={styles.chips}>
          <SkillChips skills={criteria.requiredSkills} isFilled />
        </dd>
      </div>
      <div className={styles.group}>
        <dt className={styles.term}>Preferred skills</dt>
        <dd className={styles.chips}>
          <SkillChips skills={criteria.preferredSkills} isFilled={false} />
        </dd>
      </div>
      {/* One compact line: the label and its value side by side (product owner decision). */}
      <div className={`${styles.inlineGroup} ${styles.fullWidth}`}>
        <dt className={styles.term}>Minimum experience</dt>
        <dd className={styles.value}>{criteria.minimumYears === null ? "No minimum" : yearsText(criteria.minimumYears)}</dd>
      </div>
      <div className={`${styles.group} ${styles.fullWidth}`}>
        <dt className={styles.term}>Custom criteria</dt>
        <dd className={styles.value}>
          {criteria.customCriteria.length === 0 ? (
            <span className={styles.none}>None</span>
          ) : (
            <ol className={styles.criteriaList}>
              {criteria.customCriteria.map((criterion) => (
                <li key={criterion.name} className={styles.criterion}>
                  <span className={styles.criterionName}>{criterion.name}</span>
                  <span className={styles.criterionText}>{criterion.description}</span>
                </li>
              ))}
            </ol>
          )}
        </dd>
      </div>
    </dl>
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
