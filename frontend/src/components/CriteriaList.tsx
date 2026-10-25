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

// The criteria, read only (architecture.md section 13): the role page's current criteria (Spec 2)
// and a criteria version in History (S6-B2). Every text is a React text node, never HTML (S6-AC19).
export function CriteriaList({ criteria }: { criteria: Criteria }) {
  return (
    <dl className={styles.criteria}>
      <dt className={styles.term}>Required skills</dt>
      <dd className={styles.chips}>
        <SkillChips skills={criteria.requiredSkills} isFilled />
      </dd>
      <dt className={styles.term}>Preferred skills</dt>
      <dd className={styles.chips}>
        <SkillChips skills={criteria.preferredSkills} isFilled={false} />
      </dd>
      <dt className={styles.term}>Minimum experience</dt>
      <dd className={styles.value}>{criteria.minimumYears === null ? "No minimum" : yearsText(criteria.minimumYears)}</dd>
      <dt className={styles.term}>Custom criteria</dt>
      <dd className={styles.lastValue}>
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
