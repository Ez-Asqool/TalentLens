import type { Readiness, SectionKey } from "../../form/formProgress";
import { ReadinessLine, SaveActions, SectionNav, type SaveState, type SectionStep } from "./FormOverview";
import styles from "./RoleFormOverview.module.css";

// Tablet and phone (below 960px): the sticky section strip at the top and the floating action
// bar at the bottom; the summary is not shown (D-69, docs/design/Create Role.dc.html).

export function SectionStrip({ steps, onChoose }: { steps: SectionStep[]; onChoose: (section: SectionKey) => void }) {
  return (
    <div className={styles.strip}>
      <SectionNav steps={steps} variant="strip" onChoose={onChoose} />
    </div>
  );
}

type FloatingActionBarProps = {
  readiness: Readiness;
  save: SaveState;
  // Tablet repeats the lead of the version note after a change; the full note is under the form.
  versionLead: string | null;
  isPhone: boolean;
  onCancel: () => void;
};

// data-float-bar lets the toast stack sit above the bar (UI-B8, D-70).
export function FloatingActionBar({ readiness, save, versionLead, isPhone, onCancel }: FloatingActionBarProps) {
  return (
    <div data-float-bar="true" className={styles.floatBar}>
      <div className={styles.floatStatus}>
        <ReadinessLine readiness={readiness} isSingleLine={isPhone} />
        {versionLead && (
          <span aria-hidden="true" className={styles.floatVersion}>
            {versionLead}
          </span>
        )}
      </div>
      <SaveActions {...save} variant="bar" onCancel={onCancel} />
    </div>
  );
}
