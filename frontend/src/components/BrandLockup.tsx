import Link from "next/link";
import styles from "./BrandLockup.module.css";

// The lens mark and "TalentLens" with the brass hairline, above the Log in and Sign up card
// (S1-B20, D-77). The lens sweeps once when the page opens; tokens.css stops it under reduced
// motion. Hidden from screen readers: the page title already names the product, so the lockup
// would only repeat it.
export function BrandLockup() {
  return (
    <div className={styles.lockup} aria-hidden="true">
      <span className={styles.row}>
        <LensMark isAnimated />
        <span className={styles.wordmark}>
          <span className={styles.talent}>Talent</span>Lens
        </span>
      </span>
      <span className={styles.rule} />
    </div>
  );
}

// The lens and "TalentLens" on the left of the app shell's header, a link to the dashboard
// (UI-B1, App Shell.dc.html). Static: the sweep plays on Log in and Sign up only (D-77).
export function HeaderBrandLink() {
  return (
    <Link href="/roles" aria-label="TalentLens, Roles" className={`${styles.row} ${styles.headerLink}`}>
      <LensMark isAnimated={false} />
      <span className={styles.wordmark}>
        <span className={styles.talent}>Talent</span>Lens
      </span>
    </Link>
  );
}

// The lens and "TalentLens" in the public page's header (S3-B14, D-72, D-77): not a link, nothing
// focusable, no sweep. The tab title ("Apply") does not name the product, so the wordmark stays
// readable for screen readers; only the lens is hidden.
export function StaticBrandLockup() {
  return (
    <span className={styles.row}>
      <span aria-hidden="true" className={styles.lensBox}>
        <LensMark isAnimated={false} />
      </span>
      <span className={styles.wordmark}>
        <span className={styles.talent}>Talent</span>Lens
      </span>
    </span>
  );
}

// The design's lens drawn in a 24-unit box: a ring, a highlight dot, and a handle that reaches
// past the box (overflow visible), as in docs/design/Auth Screen.dc.html.
function LensMark({ isAnimated }: { isAnimated: boolean }) {
  const sweep = isAnimated ? "tl-lens-sweep " : "";
  return (
    <svg className={`${sweep}${styles.lens}`} viewBox="0 0 24 24" focusable="false">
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
