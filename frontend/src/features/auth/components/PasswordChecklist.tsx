import { Circle, CircleCheck, CircleX } from "lucide-react";
import { PASSWORD_RULE_COPY, PASSWORD_RULES_COPY } from "../copy";
import type { PasswordRuleResult } from "../passwordRules";
import styles from "./PasswordChecklist.module.css";

type PasswordChecklistProps = {
  id: string;
  results: PasswordRuleResult[];
  // After a failed submit, unmet rules turn to the error tone (S1-B11).
  showsFailures: boolean;
};

// One line per Sign up password rule (S1-B12). The state is in the icon and in hidden text,
// never in color alone (NFR-24). Only opacity animates: the list fades in, the icons cross-fade.
export function PasswordChecklist({ id, results, showsFailures }: PasswordChecklistProps) {
  return (
    <ul id={id} aria-label={PASSWORD_RULES_COPY.listLabel} className={`tl-fade-in ${styles.list}`}>
      {results.map((result) => (
        <li key={result.id} className={styles.rule} data-state={ruleState(result, showsFailures)}>
          <span className={styles.iconBox} aria-hidden="true">
            <Circle className={`${styles.icon} ${styles.pendingIcon}`} size={16} />
            <CircleCheck className={`${styles.icon} ${styles.metIcon}`} size={16} />
            <CircleX className={`${styles.icon} ${styles.failedIcon}`} size={16} />
          </span>
          <span>
            {PASSWORD_RULE_COPY[result.id].label}
            <span className="visually-hidden">
              {result.isMet ? PASSWORD_RULES_COPY.metSuffix : PASSWORD_RULES_COPY.notMetSuffix}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function ruleState(result: PasswordRuleResult, showsFailures: boolean): string {
  if (result.isMet) return "met";
  return showsFailures ? "failed" : "pending";
}
