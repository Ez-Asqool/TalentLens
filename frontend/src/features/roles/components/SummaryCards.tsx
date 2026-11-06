import { CirclePause, FileUser, Inbox, Users, type LucideIcon } from "lucide-react";
import type { CSSProperties } from "react";
import type { RolesSummary } from "../summary";
import styles from "./SummaryCards.module.css";

type SummaryCard = {
  key: keyof RolesSummary;
  label: string;
  icon: LucideIcon;
  tone: "success" | "stone" | "brass" | "accent";
};

// The same hues and icons as the role status labels: Accepting green, Paused stone, Full brass
// with the users icon (S2-B18, S2-B19). Candidates has its own icon, so none repeats (D-68).
const CARDS: SummaryCard[] = [
  { key: "acceptingRoles", label: "Accepting roles", icon: Inbox, tone: "success" },
  { key: "pausedRoles", label: "Paused roles", icon: CirclePause, tone: "stone" },
  { key: "fullRoles", label: "Full roles", icon: Users, tone: "brass" },
  { key: "candidates", label: "Candidates", icon: FileUser, tone: "accent" },
];

// The four summary cards above the list (S2-B19). With no summary yet they are skeletons,
// hidden from screen readers; the page's busy h1 says it is loading.
export function SummaryCards({ summary }: { summary: RolesSummary | null }) {
  return (
    <ul aria-label="Summary" aria-hidden={summary === null || undefined} className={styles.cards}>
      {CARDS.map((card, index) => (
        <li key={card.key} className={`tl-enter ${styles.card}`} style={{ "--i": index } as CSSProperties}>
          {summary === null ? <CardSkeleton /> : <CardContent card={card} value={summary[card.key]} />}
        </li>
      ))}
    </ul>
  );
}

// The label comes first for screen readers ("Accepting roles 2"); the number is shown above it.
function CardContent({ card, value }: { card: SummaryCard; value: number }) {
  const Icon = card.icon;
  return (
    <>
      <span className={`${styles.tile} ${styles[card.tone]}`}>
        <Icon aria-hidden="true" size={18} />
      </span>
      <span className={styles.text}>
        <span className={styles.label}>{card.label}</span>
        <span className={styles.value}>{value}</span>
      </span>
    </>
  );
}

function CardSkeleton() {
  return (
    <>
      <span className={`tl-skeleton ${styles.tile} ${styles.skeletonTile}`} />
      <span className={styles.skeletonText}>
        <span className={`tl-skeleton ${styles.skeletonValue}`} />
        <span className={styles.skeletonLabel} />
      </span>
    </>
  );
}
