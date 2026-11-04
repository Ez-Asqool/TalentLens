import styles from "./BrandLockup.module.css";

// The lens mark and "TalentLens" with the brass hairline, above the Log in and Sign up card
// (S1-B20, D-77). The lens sweeps once when the page opens; tokens.css stops it under reduced
// motion. Hidden from screen readers: the page title already names the product, so the lockup
// would only repeat it.
export function BrandLockup() {
  return (
    <div className={styles.lockup} aria-hidden="true">
      <span className={styles.row}>
        <LensMark />
        <span className={styles.wordmark}>
          <span className={styles.talent}>Talent</span>Lens
        </span>
      </span>
      <span className={styles.rule} />
    </div>
  );
}

// The design's lens drawn in a 24-unit box: a ring, a highlight dot, and a handle that reaches
// past the box (overflow visible), as in docs/design/Auth Screen.dc.html.
function LensMark() {
  return (
    <svg className={`tl-lens-sweep ${styles.lens}`} viewBox="0 0 24 24" focusable="false">
      <circle cx="12" cy="12" r="10.75" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <circle cx="8.5" cy="8.5" r="3" fill="currentColor" />
      <line
        x1="20.56"
        y1="23.31"
        x2="24.44"
        y2="27.19"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
