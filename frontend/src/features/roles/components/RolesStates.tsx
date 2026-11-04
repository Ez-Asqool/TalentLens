import { Briefcase, Link as LinkIcon, Plus, RefreshCw, Sparkles, TriangleAlert, type LucideIcon } from "lucide-react";
import type { CSSProperties } from "react";
import { Button } from "@/components/Button";
import { MAX_ROLES_PER_USER } from "@/lib/constants";
import styles from "./RolesStates.module.css";

type EmptyStep = { label: string; icon: LucideIcon; tone: "accent" | "brass" | "success" };

const EMPTY_STEPS: EmptyStep[] = [
  { label: "Create a role", icon: Briefcase, tone: "accent" },
  { label: "Share the link", icon: LinkIcon, tone: "brass" },
  { label: "Get AI evaluations", icon: Sparkles, tone: "success" },
];

// Each step enters after the block; the steps follow one another (Roles Dashboard.dc.html).
const FIRST_STEP_ENTER_STEP = 3;
const STEP_ENTER_SPACING = 2;

const EMPTY_HEADING_ID = "roles-empty-heading";

// "Dashboard empty" (S2-B1): what a role is, three connected steps, and Create role.
export function RolesEmpty() {
  return (
    <section aria-labelledby={EMPTY_HEADING_ID} className={`tl-enter ${styles.block}`}>
      <h2 id={EMPTY_HEADING_ID} className={styles.title}>
        Create your first role
      </h2>
      <p className={styles.description}>
        A role holds your criteria and a public application link. Everyone who applies is evaluated against the same
        criteria.
      </p>
      <div className={styles.steps}>
        <span aria-hidden="true" className={styles.connector} />
        <ol aria-label="How it works" className={styles.stepList}>
          {EMPTY_STEPS.map((step, index) => (
            <EmptyStepItem key={step.label} step={step} index={index} />
          ))}
        </ol>
      </div>
      <div className={styles.actions}>
        <Button variant="primary" icon={Plus} href="/roles/new">
          Create role
        </Button>
      </div>
      <p className={styles.note}>You can have up to {MAX_ROLES_PER_USER} roles.</p>
    </section>
  );
}

function EmptyStepItem({ step, index }: { step: EmptyStep; index: number }) {
  const Icon = step.icon;
  const enterStep = FIRST_STEP_ENTER_STEP + index * STEP_ENTER_SPACING;
  return (
    <li className={`tl-enter ${styles.step}`} style={{ "--tl-enter-step": enterStep } as CSSProperties}>
      <span className={`${styles.stepTile} ${styles[step.tone]}`}>
        <Icon aria-hidden="true" size={20} />
        <span aria-hidden="true" className={styles.stepNumber}>
          {index + 1}
        </span>
      </span>
      <span className={styles.stepLabel}>{step.label}</span>
    </li>
  );
}

// "Dashboard error" (S2-B1): announced at once, with Try again. The list has no "not found" case.
export function RolesError({ onRetry }: { onRetry: () => void }) {
  return (
    <section role="alert" className={`tl-enter ${styles.block}`}>
      <span className={styles.errorIcon}>
        <TriangleAlert aria-hidden="true" size={22} />
      </span>
      <h2 className={`${styles.title} ${styles.errorTitle}`}>Roles couldn’t be loaded</h2>
      <p className={`${styles.description} ${styles.errorDescription}`}>
        The connection was interrupted before your roles arrived. Nothing has been lost.
      </p>
      <div className={styles.actions}>
        <Button variant="secondary" icon={RefreshCw} onClick={onRetry}>
          Try again
        </Button>
      </div>
    </section>
  );
}
