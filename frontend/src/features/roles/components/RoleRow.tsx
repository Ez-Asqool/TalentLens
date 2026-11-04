import Link from "next/link";
import { ChevronRight, Link as LinkIcon } from "lucide-react";
import type { CSSProperties } from "react";
import { roleMonogram } from "@/components/ShellSidebar";
import { formatDate } from "@/lib/dates";
import { applicationsFillRatio, ROLE_STATUS_WORDS } from "../roleStatus";
import type { RoleStatus, RoleSummary } from "../types";
import { RoleStatusLabel } from "./RoleStatusLabel";
import styles from "./RoleRow.module.css";

type RoleRowProps = {
  role: RoleSummary;
  // Position in the list, for the staggered entrance.
  index: number;
  onCopyLink: (role: RoleSummary) => void;
};

// Extra stagger steps after the row itself, so the bar settles in last.
const ROW_ENTER_STEP = 3;
const BAR_ENTER_STEP = 7;

function getFillClass(status: RoleStatus, applicationsLeft: number | null): string {
  if (status === "disabled") return styles.fillMuted;
  if (status === "full" || applicationsLeft !== null) return styles.fillBrass;
  return styles.fillAccent;
}

// The title link covers the whole row, so it carries the row's complete accessible name.
function describeRole(role: RoleSummary, createdDate: string): string {
  const leftNote = role.applicationsLeft === null ? "" : `, ${role.applicationsLeft} left`;
  return `${role.title}. ${ROLE_STATUS_WORDS[role.status]}. ${role.candidateCount} of ${role.maxApplications} applications${leftNote}. Created ${createdDate}.`;
}

// One dashboard row (S2-B1, S2-B20): monogram, title, created date, status, counter N / max with
// "N left", Copy link, and the chevron. The whole row opens the role through the title link's
// overlay; Copy link sits above that overlay, so it never opens the role. From 600px the rows
// line up in columns; below, each row is a card. Status and "N left" come from the backend.
export function RoleRow({ role, index, onCopyLink }: RoleRowProps) {
  const { status, applicationsLeft } = role;
  const createdDate = formatDate(role.createdAt);

  return (
    <li className="tl-enter" style={{ "--i": index, "--tl-enter-step": ROW_ENTER_STEP } as CSSProperties}>
      <div className={styles.row}>
        <span aria-hidden="true" className={styles.hoverShadow} />
        <span aria-hidden="true" className={styles.edge} />
        <span className={styles.identity}>
          <span aria-hidden="true" className={styles.monogram}>
            {roleMonogram(role.title)}
          </span>
          <span className={styles.titleStack}>
            <Link href={`/roles/${role.id}`} aria-label={describeRole(role, createdDate)} className={styles.titleLink}>
              {role.title}
            </Link>
            <span className={styles.createdCard}>Created {createdDate}</span>
          </span>
          <ChevronRight aria-hidden="true" size={16} className={styles.chevronCard} />
        </span>
        <span className={styles.created}>{createdDate}</span>
        <span className={styles.status}>
          <RoleStatusLabel status={status} />
        </span>
        <span className={styles.counter}>
          <span className={styles.counterLine}>
            <span className={styles.count}>
              {role.candidateCount}{" "}
              <span className={styles.max}>
                / {role.maxApplications}
                <span className={styles.cardOnly}> applications</span>
              </span>
            </span>
            {applicationsLeft !== null && <span className={styles.left}>{applicationsLeft} left</span>}
          </span>
          <span aria-hidden="true" className={styles.track}>
            <span
              className={`tl-grow-x ${styles.fill} ${getFillClass(status, applicationsLeft)}`}
              style={
                {
                  "--fill-ratio": applicationsFillRatio(role.candidateCount, role.maxApplications),
                  "--tl-enter-step": BAR_ENTER_STEP,
                } as CSSProperties
              }
            />
          </span>
        </span>
        <span className={styles.actions}>
          {/* The visible "Copy link" is part of the name, so voice control finds it (WCAG 2.5.3). */}
          <button
            type="button"
            onClick={() => onCopyLink(role)}
            aria-label={`Copy link for ${role.title}`}
            title="Copy link"
            className={styles.copy}
          >
            <LinkIcon aria-hidden="true" size={16} />
            <span className={styles.cardOnly}>Copy link</span>
          </button>
          <ChevronRight aria-hidden="true" size={16} className={styles.chevron} />
        </span>
      </div>
    </li>
  );
}
