import styles from "./CandidateDetails.module.css";

type ExtractedTextProps = {
  text: string;
  label: string;
  // The desktop and tablet tab has the viewer's height; mobile scrolls after a shorter height.
  isTall: boolean;
};

// The CV text as one React text node: tags and scripts in it appear as typed and never run
// (S4-AC5, S4-E10). Line breaks are kept, long lines wrap, and long text scrolls (S4-E11). The
// region can be focused, so keyboard users can scroll it.
export function ExtractedText({ text, label, isTall }: ExtractedTextProps) {
  return (
    <div tabIndex={0} role="region" aria-label={label} className={isTall ? styles.textArea : styles.textAreaShort}>
      <p className={styles.text}>{text}</p>
    </div>
  );
}
