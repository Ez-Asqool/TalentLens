import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { CSSProperties } from "react";
import { formatDate } from "@/lib/dates";
import {
  getApplicationsFillRatio,
  getApplicationsLeftNote,
  getRoleStatus,
  ROLE_STATUS_WORDS,
} from "../roleStatus";
import type { RoleStatus, RoleSummary } from "../types";
import { RoleStatusLabel } from "./RoleStatusLabel";
import styles from "./RoleRow.module.css";

type RoleRowProps = {
  role: RoleSummary;
  // Position in the list, for the staggered entrance.
  index: number;
};

// Extra stagger steps after the row itself, so the label and then the bar settle in last.
const LABEL_ENTER_STEP = 3;
const BAR_ENTER_STEP = 4;

function getFillClass(status: RoleStatus, applicationsLeft: number | null): string {
  if (status === "disabled") return styles.fillMuted;
  if (status === "full" || applicationsLeft !== null) return styles.fillBrass;
  return styles.fillAccent;
}

// The whole row is one link, so it gets one complete accessible name.
function describeRole(role: RoleSummary, status: RoleStatus, applicationsLeft: number | null, createdDate: string) {
  const leftNote = applicationsLeft === null ? "" : `, ${applicationsLeft} left`;
  return `${role.title}. ${ROLE_STATUS_WORDS[status]}. ${role.applicationCount} of ${role.maxApplications} applications${leftNote}. Created ${createdDate}.`;
}

// One dashboard row (S2-B1): title, created date, status, counter N / max, and "N left".
export function RoleRow({ role, index }: RoleRowProps) {
  const status = getRoleStatus(role);
  const applicationsLeft = getApplicationsLeftNote(role);
  const createdDate = formatDate(role.createdAt);

  return (
    <li className="tl-enter" style={{ "--i": index } as CSSProperties}>
      <Link
        href={`/roles/${role.id}`}
        aria-label={describeRole(role, status, applicationsLeft, createdDate)}
        className={`tl-lift ${styles.row}`}
      >
        <span className={styles.title}>{role.title}</span>
        <span className={styles.created}>
          <span className={styles.createdPrefix}>Created </span>
          {createdDate}
        </span>
        <span
          className={`tl-fade-in ${styles.status}`}
          style={{ "--tl-enter-step": LABEL_ENTER_STEP } as CSSProperties}
        >
          <RoleStatusLabel status={status} />
        </span>
        <span className={styles.counter}>
          <span className={styles.counterLine}>
            <span className={styles.count}>
              {role.applicationCount}{" "}
              <span className={styles.max}>
                / {role.maxApplications}
                <span className={styles.mobileOnly}> applications</span>
              </span>
            </span>
            {applicationsLeft !== null && <span className={styles.left}>{applicationsLeft} left</span>}
          </span>
          <span aria-hidden="true" className={styles.track}>
            <span
              className={`tl-grow-x ${styles.fill} ${getFillClass(status, applicationsLeft)}`}
              style={
                {
                  "--fill-ratio": getApplicationsFillRatio(role),
                  "--tl-enter-step": BAR_ENTER_STEP,
                } as CSSProperties
              }
            />
          </span>
        </span>
        <ChevronRight aria-hidden="true" size={16} className={styles.chevron} />
      </Link>
    </li>
  );
}
