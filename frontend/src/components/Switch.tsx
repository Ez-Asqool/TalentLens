import styles from "./Switch.module.css";

type SwitchProps = {
  isOn: boolean;
  labelId: string;
  descriptionId: string;
  // While the change is being saved the switch does not take another press (S2-E20 rule).
  isBusy: boolean;
  onToggle: () => void;
};

// An on/off switch. A native button, so Space and Enter toggle it; the state is read from
// aria-checked, never from color alone (NFR-24).
export function Switch({ isOn, labelId, descriptionId, isBusy, onToggle }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      aria-labelledby={labelId}
      aria-describedby={descriptionId}
      // Not disabled while busy: a disabled button would drop keyboard focus mid-change.
      aria-busy={isBusy || undefined}
      aria-disabled={isBusy || undefined}
      onClick={isBusy ? undefined : onToggle}
      className={`${styles.switch} ${isOn ? styles.on : ""}`}
    >
      <span aria-hidden="true" className={styles.thumb} />
    </button>
  );
}
