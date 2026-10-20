import { descriptionBlocks } from "../descriptionBlocks";
import styles from "./ApplicationPage.module.css";

// The role description as plain text (S3-B11, D-50): every string is a React text node, so tags
// or markdown typed by the recruiter show as the characters they are (S3-AC17, S3-AC27).
export function RoleDescription({ description }: { description: string }) {
  return (
    <div className={styles.description}>
      {descriptionBlocks(description).map((block, blockIndex) => (
        <div key={blockIndex} className={styles.descriptionBlock}>
          {block.map((part, partIndex) =>
            part.kind === "text" ? (
              <p key={partIndex} className={styles.descriptionText}>
                {part.text}
              </p>
            ) : (
              <ul key={partIndex} className={styles.descriptionList}>
                {part.items.map((item, itemIndex) => (
                  <li key={itemIndex} className={styles.descriptionItem}>
                    <span aria-hidden="true" className={styles.bulletBox}>
                      <span className={styles.bullet} />
                    </span>
                    <span className={styles.itemText}>{item}</span>
                  </li>
                ))}
              </ul>
            ),
          )}
        </div>
      ))}
    </div>
  );
}
