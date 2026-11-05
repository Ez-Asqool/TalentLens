import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./PageHeader.module.css";

type PageHeaderProps = {
  title: string;
  // The role title as a muted line above the h1 (the "context" variant: the candidate list,
  // History, Version details, Edit role).
  context?: string;
  // A back link above the context (the "back" variant: "Back to candidates" on Candidate details,
  // "Back to evaluations" on the evaluation page, UI-B6).
  back?: { href: string; label: string };
  // Buttons beside the title. They keep their size and never overlap the title or the context:
  // the title block shrinks and wraps, and the actions wrap below it when there is no room.
  actions?: ReactNode;
  // A line under the h1, inside the title block, for example the role page's status and created
  // date. It wraps with the title, so the actions never overlap it either.
  meta?: ReactNode;
  titleId?: string;
  // Makes the whole title a link inside the h1, in the title's own look (the evaluation page's
  // candidate name, S6-B12).
  titleHref?: string;
};

// The page's one visible h1, in the page-title style (UI-B10, D-73). Variants: title only,
// context above, back plus context.
export function PageHeader({ title, context, back, actions, meta, titleId, titleHref }: PageHeaderProps) {
  return (
    <header className={styles.header}>
      <div className={styles.titleBlock}>
        {back && (
          <Link href={back.href} className={styles.back}>
            <ArrowLeft aria-hidden="true" size={16} />
            {back.label}
          </Link>
        )}
        {context && <span className={styles.context}>{context}</span>}
        <h1 id={titleId} className={styles.title}>
          {titleHref ? (
            <Link href={titleHref} className={styles.titleLink}>
              {title}
            </Link>
          ) : (
            title
          )}
        </h1>
        {meta && <div className={styles.meta}>{meta}</div>}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </header>
  );
}

// The visually hidden h1 of a loading state, beside the skeleton, so the state still has
// exactly one h1 (UI-B10). For example "Loading candidate".
export function LoadingTitle({ children }: { children: string }) {
  return (
    <h1 aria-busy="true" className="visually-hidden">
      {children}
    </h1>
  );
}
