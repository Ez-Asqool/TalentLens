import { Minus, Plus } from "lucide-react";
import type { KeyboardEvent, ReactNode } from "react";
import { stepAvailability, steppedValue } from "../../form/formProgress";
import styles from "./RoleForm.module.css";

type NumberStepperProps = {
  id: string;
  value: string;
  min: number;
  max: number;
  // Minimum years: one step down from the minimum empties the field, shown as "None".
  canBeEmpty: boolean;
  placeholder?: string;
  unit: string;
  decreaseLabel: string;
  increaseLabel: string;
  isInvalid: boolean;
  describedById: string;
  isReadOnly: boolean;
  onChange: (value: string) => void;
  onBlur: () => void;
};

// A whole-number field between a minus and a plus button (the design's number stepper). The field
// stays text, so a value that is not a number gets the form's own message. ArrowUp and ArrowDown
// in the field step like the buttons. A button at its limit stays focusable and says it is
// unavailable (aria-disabled), so it is still reached and read.
export function NumberStepper({
  id,
  value,
  min,
  max,
  canBeEmpty,
  placeholder,
  unit,
  decreaseLabel,
  increaseLabel,
  isInvalid,
  describedById,
  isReadOnly,
  onChange,
  onBlur,
}: NumberStepperProps) {
  const { canDecrease, canIncrease } = stepAvailability(value, min, max, canBeEmpty);

  function step(delta: 1 | -1) {
    if (isReadOnly) return;
    if (delta < 0 ? !canDecrease : !canIncrease) return;
    onChange(steppedValue({ text: value, delta, min, max, canBeEmpty }));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    step(event.key === "ArrowUp" ? 1 : -1);
  }

  return (
    <div className={styles.stepper}>
      <StepButton label={decreaseLabel} controls={id} isUnavailable={!canDecrease || isReadOnly} onPress={() => step(-1)}>
        <Minus aria-hidden="true" size={16} />
      </StepButton>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={onBlur}
        readOnly={isReadOnly}
        aria-invalid={isInvalid ? true : undefined}
        aria-describedby={describedById}
        className={`${styles.input} ${styles.stepperInput}`}
      />
      <StepButton label={increaseLabel} controls={id} isUnavailable={!canIncrease || isReadOnly} onPress={() => step(1)}>
        <Plus aria-hidden="true" size={16} />
      </StepButton>
      <span className={styles.unit}>{unit}</span>
    </div>
  );
}

type StepButtonProps = {
  label: string;
  controls: string;
  isUnavailable: boolean;
  onPress: () => void;
  children: ReactNode;
};

function StepButton({ label, controls, isUnavailable, onPress, children }: StepButtonProps) {
  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={label}
      aria-controls={controls}
      aria-disabled={isUnavailable ? true : undefined}
      className={`tl-press ${styles.stepButton}`}
    >
      {children}
    </button>
  );
}
