"use client";

import { Check, Copy, RefreshCw } from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import { Button } from "@/components/Button";
import { Switch } from "@/components/Switch";
import { ROLE_NEARLY_FULL_REMAINING } from "@/lib/constants";
import { applicationsFillRatio, isAtMaximum } from "../../roleStatus";
import type { RoleDetail } from "../../types";
import { RoleStatusLabel } from "../RoleStatusLabel";
import styles from "./RolePage.module.css";

// How long the button says "Copied", from the Spec 2 design. A value of this component only.
const COPIED_VISIBLE_MILLISECONDS = 2400;

const LINK_ID = "role-public-link";
const SWITCH_LABEL_ID = "role-switch-label";
const SWITCH_DESCRIPTION_ID = "role-switch-description";

// The public link candidates open (S2-B6). The app's own origin, so it works on every host.
export function publicLinkFor(token: string): string {
  return `${window.location.origin}/apply/${token}`;
}

// Status text of the Copy table. Full is N >= max (S2-B9, S2-E12), so "reached" covers a count
// above a lowered maximum too.
function statusExplanation(role: RoleDetail): string {
  const reachedMaximum = isAtMaximum(role.candidateCount, role.maxApplications);
  if (role.status === "accepting") return "Candidates can apply with this link.";
  if (role.status === "full") {
    return `The maximum of ${role.maxApplications} applications is reached. The link shows the closed page. To accept more, raise the maximum in Edit.`;
  }
  return reachedMaximum
    ? `Applications are turned off, and the maximum of ${role.maxApplications} is reached. The link shows the closed page.`
    : "Applications are turned off. The link shows the closed page.";
}

function switchExplanation(role: RoleDetail): string {
  if (!role.acceptingApplications) return "Turn on to accept applications with this link again.";
  return isAtMaximum(role.candidateCount, role.maxApplications)
    ? "On, but the role is full. Raise the maximum to accept more."
    : "Turn off to stop new applications. The link stays the same.";
}

// The bar is brass when the role is full or near it (the dashboard's "N left" rule), muted when
// applications are off, emerald otherwise.
function barTone(role: RoleDetail): string {
  if (role.status === "disabled") return styles.barMuted;
  const left = role.maxApplications - role.candidateCount;
  return left <= ROLE_NEARLY_FULL_REMAINING ? styles.barBrass : styles.barAccent;
}

type PublicLinkCardProps = {
  role: RoleDetail;
  isSwitchBusy: boolean;
  onCopy: (link: string) => Promise<boolean>;
  onRegenerate: () => void;
  onToggle: () => void;
};

export function PublicLinkCard({ role, isSwitchBusy, onCopy, onRegenerate, onToggle }: PublicLinkCardProps) {
  // "Copied" belongs to the token that was copied, so a new link shows "Copy link" again.
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const isCopied = copiedToken === role.publicToken;
  // Recruiter pages render in the browser only (the session check comes first), so window exists.
  const link = publicLinkFor(role.publicToken);
  const reachedMaximum = isAtMaximum(role.candidateCount, role.maxApplications);

  useEffect(() => {
    if (copiedToken === null) return;
    const timer = setTimeout(() => setCopiedToken(null), COPIED_VISIBLE_MILLISECONDS);
    return () => clearTimeout(timer);
  }, [copiedToken]);

  async function copy() {
    const copiedFrom = role.publicToken;
    if (await onCopy(link)) setCopiedToken(copiedFrom);
  }

  return (
    <aside aria-labelledby="role-link-heading" className={`${styles.card} ${styles.linkCard}`}>
      <div className={styles.linkIntro}>
        <div className={styles.cardHeadingRow}>
          <h2 id="role-link-heading" className={styles.cardHeading}>
            Public link
          </h2>
          <RoleStatusLabel status={role.status} />
        </div>
        <p className={styles.smallMuted}>{statusExplanation(role)}</p>
      </div>

      <div className={styles.linkBlock}>
        <span id={LINK_ID} key={link} className={`tl-fade-in ${styles.link}`}>
          {link}
        </span>
        <div className={styles.linkActions}>
          <Button variant="primary" icon={isCopied ? Check : Copy} onClick={copy} describedById={LINK_ID} isSmall>
            {isCopied ? "Copied" : "Copy link"}
          </Button>
          <Button variant="secondary" icon={RefreshCw} onClick={onRegenerate} isSmall>
            Regenerate link
          </Button>
        </div>
      </div>

      <div aria-hidden="true" className={styles.divider} />

      <div className={styles.counterBlock}>
        <span className={styles.overline}>Applications</span>
        <div className={styles.counterLine}>
          <span aria-label={`${role.candidateCount} of ${role.maxApplications} applications`} className={styles.counter}>
            {role.candidateCount} <span className={styles.counterMax}>/ {role.maxApplications}</span>
          </span>
          {reachedMaximum && <span className={styles.counterNote}>Maximum reached</span>}
        </div>
        <span aria-hidden="true" className={styles.track}>
          <span
            className={`tl-grow-x ${styles.fill} ${barTone(role)}`}
            style={{ "--fill-ratio": applicationsFillRatio(role.candidateCount, role.maxApplications) } as CSSProperties}
          />
        </span>
      </div>

      <div aria-hidden="true" className={styles.divider} />

      <div className={styles.switchRow}>
        <div className={styles.switchText}>
          <span id={SWITCH_LABEL_ID} className={styles.switchLabel}>
            Accept applications
          </span>
          <span id={SWITCH_DESCRIPTION_ID} className={styles.smallMuted}>
            {switchExplanation(role)}
          </span>
        </div>
        <Switch
          isOn={role.acceptingApplications}
          labelId={SWITCH_LABEL_ID}
          descriptionId={SWITCH_DESCRIPTION_ID}
          isBusy={isSwitchBusy}
          onToggle={onToggle}
        />
      </div>
    </aside>
  );
}
