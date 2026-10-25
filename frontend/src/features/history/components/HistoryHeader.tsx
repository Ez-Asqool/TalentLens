import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./History.module.css";

type HistoryHeaderProps = {
  overline: string;
  backLabel: string;
  backHref: string;
  // The h1 and anything that sits on its line (a marker, a link).
  title: ReactNode;
  children?: ReactNode;
};

// The header of every History screen: the overline with the way back on the right, the title,
// then the lines below it (design: "same header as the other role screens").
export function HistoryHeader({ overline, backLabel, backHref, title, children }: HistoryHeaderProps) {
  return (
    <div className={styles.header}>
      <div className={styles.titleGroup}>
        <div className={styles.topLine}>
          <span className={styles.overline}>{overline}</span>
          <Link href={backHref} className={styles.backLink}>
            {backLabel}
            <ArrowRight aria-hidden="true" size={16} />
          </Link>
        </div>
        {title}
      </div>
      {children}
    </div>
  );
}
