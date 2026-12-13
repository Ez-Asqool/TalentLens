import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "./Button";
import styles from "./StateBlock.module.css";

// The three levels of the design ("State blocks", TalentLens Design System.dc.html, D-87):
// "page" replaces the whole page, "area" sits under a page header that stays, "section" sits
// inside a section that has other content.
export type StateBlockLevel = "page" | "area" | "section";

type HeadingLevel = 1 | 2 | 3;

// The single way forward. Primary for page and area blocks, Secondary for section blocks; a block
// passes "secondary" when the same action is already visible next to it (Clear filters, D-87).
export type StateBlockAction = {
  label: string;
  icon?: LucideIcon;
  variant?: "primary" | "secondary";
} & ({ href: string; onClick?: never } | { onClick: () => void; href?: never });

type StateBlockProps = {
  level: StateBlockLevel;
  // Icon and tone follow the design: map-pin-off orange (Page not found only), search-x orange
  // (not found), triangle-alert red (errors), inbox grey (empty), search-x grey (no results).
  icon: LucideIcon;
  tone: "accent" | "error" | "muted";
  title: string;
  description?: string;
  // Only when the tag differs from the level's own (h1, h2, h3): a block inside a dialog.
  headingLevel?: HeadingLevel;
  // Error states are announced as soon as they appear.
  isAlert?: boolean;
  // Without the card, for a block inside a dialog that pads it (the comparison).
  isFrameless?: boolean;
  action?: StateBlockAction;
  // Anything else under the sentence: the public link row, a second action.
  children?: ReactNode;
};

const HEADING_OF_LEVEL: Record<StateBlockLevel, HeadingLevel> = { page: 1, area: 2, section: 3 };

const DEFAULT_VARIANT_OF_LEVEL: Record<StateBlockLevel, "primary" | "secondary"> = {
  page: "primary",
  area: "primary",
  section: "secondary",
};

// The centred block for a Not found, load error, empty, or no-results state.
export function StateBlock({
  level,
  icon: Icon,
  tone,
  title,
  description,
  headingLevel,
  isAlert = false,
  isFrameless = false,
  action,
  children,
}: StateBlockProps) {
  const Heading = `h${headingLevel ?? HEADING_OF_LEVEL[level]}` as const;
  const frameClass = isFrameless ? styles.frameless : "";
  return (
    <section role={isAlert ? "alert" : undefined} className={`tl-enter ${styles.block} ${styles[level]} ${frameClass}`}>
      <span className={`${styles.tile} ${styles[tone]}`}>
        <Icon aria-hidden="true" />
      </span>
      {/* A page-level h1 is the page's one h1, in the page-title style (UI-B10). */}
      <Heading className={styles.title}>{title}</Heading>
      {description && <p className={styles.description}>{description}</p>}
      {(action || children) && (
        <div className={styles.actions}>
          {action && <StateBlockButton action={action} level={level} />}
          {children}
        </div>
      )}
    </section>
  );
}

function StateBlockButton({ action, level }: { action: StateBlockAction; level: StateBlockLevel }) {
  const variant = action.variant ?? DEFAULT_VARIANT_OF_LEVEL[level];
  return (
    <Button variant={variant} icon={action.icon} href={action.href} onClick={action.onClick} hasTabletTouchTarget>
      {action.label}
    </Button>
  );
}
