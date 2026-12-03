import { BadgeCheck, RotateCcwClock } from "lucide-react";
import styles from "./History.module.css";

type HistoryMarkerProps = {
  // "current": the latest criteria version (S6-B1); "latest" and "notLatest": an evaluation of
  // the candidate (S6-B11, S6-B13).
  kind: "current" | "latest" | "notLatest";
  // The short word of the Evaluations section ("Latest") instead of "Latest evaluation".
  isShort?: boolean;
};

const WORDS = {
  current: "Current",
  latest: "Latest evaluation",
  notLatest: "Not the latest evaluation of this candidate",
};

// A word and an icon, never color alone (NFR-24). Current and Latest share the accent style; Not
// latest is a quiet stone marker (design assumption).
export function HistoryMarker({ kind, isShort = false }: HistoryMarkerProps) {
  if (kind === "notLatest") {
    return (
      <span className={styles.quietMarker}>
        <RotateCcwClock aria-hidden="true" size={14} className={styles.markerIcon} />
        {WORDS.notLatest}
      </span>
    );
  }
  return (
    <span className={styles.marker}>
      <BadgeCheck aria-hidden="true" size={14} className={styles.markerIcon} />
      {kind === "latest" && isShort ? "Latest" : WORDS[kind]}
    </span>
  );
}
