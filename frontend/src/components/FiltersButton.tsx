import { ChevronDown, SlidersHorizontal } from "lucide-react";
import type { Ref } from "react";
import styles from "./FiltersButton.module.css";

type FiltersButtonProps = {
  isOpen: boolean;
  // The number of applied filters, from lib/listQuery's activeFilterCount.
  activeCount: number;
  // The id of the filter container the button opens and closes.
  controlsId: string;
  onToggle: () => void;
  // The page moves focus back here when the container closes from inside (Apply).
  ref?: Ref<HTMLButtonElement>;
};

// The "Filters" button of a collapsible filter container (S4-B32, D-74): it reports expanded or
// collapsed and the container it controls, and reads "Filters · N" when N filters are applied.
// Shared because a version's candidate list gets the same button (S6-B21).
export function FiltersButton({ isOpen, activeCount, controlsId, onToggle, ref }: FiltersButtonProps) {
  const isHighlighted = isOpen || activeCount > 0;
  return (
    <button
      ref={ref}
      type="button"
      aria-expanded={isOpen}
      aria-controls={controlsId}
      onClick={onToggle}
      className={`tl-press ${styles.button} ${isHighlighted ? styles.highlighted : ""}`}
    >
      <SlidersHorizontal aria-hidden="true" size={16} />
      {activeCount > 0 ? `Filters · ${activeCount}` : "Filters"}
      <ChevronDown aria-hidden="true" size={14} className={isOpen ? styles.chevronOpen : styles.chevron} />
    </button>
  );
}
