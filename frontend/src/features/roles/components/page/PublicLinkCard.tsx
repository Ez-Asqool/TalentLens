"use client";

import { Check, Copy, Inbox, Link as LinkIcon, RefreshCw } from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import { Button } from "@/components/Button";
import { Switch } from "@/components/Switch";
import { COPIED_FEEDBACK_MILLISECONDS } from "@/lib/constants";
import { publicLinkFor } from "@/lib/publicLink";
import {
  applicationsBarTone,
  applicationsFillRatio,
  isAtMaximum,
  nearlyFullApplicationsLeft,
  type ApplicationsBarTone,
} from "../../roleStatus";
import type { RoleDetail } from "../../types";
import { RoleStatusLabel } from "../RoleStatusLabel";
import styles from "./RolePageView.module.css";

const LINK_HEADING_ID = "role-link-heading";
const APPLICATIONS_HEADING_ID = "role-applications-heading";
const LINK_ID = "role-public-link";
const SWITCH_LABEL_ID = "role-switch-label";
const SWITCH_DESCRIPTION_ID = "role-switch-description";

// Status text of S2-B25. Full is N >= max (S2-B9, S2-E12), so "reached" covers a count above a
// lowered maximum too.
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

const BAR_CLASSES: Record<ApplicationsBarTone, string> = {
  muted: styles.barMuted,
  brass: styles.barBrass,
  accent: styles.barAccent,
};

// The dashboard's bar rule (roleStatus.ts), with "N left" worked out here, because the role's
// answer does not carry it.
function barClass(role: RoleDetail): string {
  const applicationsLeft = nearlyFullApplicationsLeft(role.status, role.candidateCount, role.maxApplications);
  return BAR_CLASSES[applicationsBarTone(role.status, applicationsLeft)];
}

type PublicLinkCardProps = {
  role: RoleDetail;
  className: string;
  onCopy: (link: string) => Promise<boolean>;
  onRegenerate: () => void;
};

// The public link with its status (S2-B6, S2-B25), Copy link and Regenerate link (S2-B8).
export function PublicLinkCard({ role, className, onCopy, onRegenerate }: PublicLinkCardProps) {
  // "Link copied" belongs to the token that was copied, so a new link shows "Copy link" again.
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const isCopied = copiedToken === role.publicToken;
  // Recruiter pages render in the browser only (the session check comes first), so window exists.
  // The same function as the dashboard's Copy link (D-68).
  const link = publicLinkFor(role.publicToken);

  useEffect(() => {
    if (copiedToken === null) return;
    const timer = setTimeout(() => setCopiedToken(null), COPIED_FEEDBACK_MILLISECONDS);
    return () => clearTimeout(timer);
  }, [copiedToken]);

  async function copy() {
    const copiedFrom = role.publicToken;
    if (await onCopy(link)) setCopiedToken(copiedFrom);
  }

  return (
    <section aria-labelledby={LINK_HEADING_ID} className={`${styles.card} ${className}`}>
      <div className={styles.cardHead}>
        <span className={`${styles.tile} ${styles.tileAccent}`}>
          <LinkIcon aria-hidden="true" size={20} />
        </span>
        <div className={styles.headingLine}>
          <h2 id={LINK_HEADING_ID} className={styles.cardHeading}>
            Public link
          </h2>
          <RoleStatusLabel status={role.status} />
        </div>
      </div>
      <p className={styles.smallMuted}>{statusExplanation(role)}</p>
      <div className={styles.linkBox}>
        {/* Keyed by the link, so a regenerated link fades in. */}
        <code id={LINK_ID} key={link} className={`tl-fade-in ${styles.link}`}>
          {link}
        </code>
      </div>
      <div className={styles.linkActions}>
        <span className={`${styles.copyAction} ${isCopied ? styles.copied : ""}`}>
          <Button variant="secondary" icon={isCopied ? Check : Copy} onClick={copy} describedById={LINK_ID} isSmall>
            {isCopied ? "Link copied" : "Copy link"}
          </Button>
        </span>
        <Button variant="text" icon={RefreshCw} onClick={onRegenerate} isSmall>
          Regenerate link
        </Button>
      </div>
    </section>
  );
}

type ApplicationsCardProps = {
  role: RoleDetail;
  className: string;
  isSwitchBusy: boolean;
  onToggle: () => void;
};

// The counter N / max (S2-B16) with its bar, and the Accept applications switch (S2-B7, S2-B25).
export function ApplicationsCard({ role, className, isSwitchBusy, onToggle }: ApplicationsCardProps) {
  const reachedMaximum = isAtMaximum(role.candidateCount, role.maxApplications);

  return (
    <section aria-labelledby={APPLICATIONS_HEADING_ID} className={`${styles.card} ${className}`}>
      <div className={styles.cardHead}>
        <span className={`${styles.tile} ${styles.tileSuccess}`}>
          <Inbox aria-hidden="true" size={20} />
        </span>
        <h2 id={APPLICATIONS_HEADING_ID} className={styles.cardHeading}>
          Applications
        </h2>
      </div>
      <div className={styles.counterBlock}>
        <p className={styles.counterLine}>
          <span aria-hidden="true" className={styles.counter}>
            <span className={styles.count}>{role.candidateCount}</span>{" "}
            <span className={styles.countMax}>/ {role.maxApplications}</span>
          </span>
          {/* "38 / 50" read as words (a plain span's aria-label is not read by every reader). */}
          <span className="visually-hidden">
            {role.candidateCount} of {role.maxApplications} applications
          </span>
          {reachedMaximum && <span className={styles.counterNote}>Maximum reached</span>}
        </p>
        <span aria-hidden="true" className={styles.track}>
          <span
            className={`tl-grow-x ${styles.fill} ${barClass(role)}`}
            style={{ "--fill-ratio": applicationsFillRatio(role.candidateCount, role.maxApplications) } as CSSProperties}
          />
        </span>
      </div>
      <div aria-hidden="true" className={styles.divider} />
      {/* The label wraps the switch, so a press on the text toggles it as in the design. */}
      <label className={styles.switchRow}>
        <Switch
          isOn={role.acceptingApplications}
          labelId={SWITCH_LABEL_ID}
          descriptionId={SWITCH_DESCRIPTION_ID}
          isBusy={isSwitchBusy}
          onToggle={onToggle}
        />
        <span className={styles.switchText}>
          <span id={SWITCH_LABEL_ID} className={styles.switchLabel}>
            Accept applications
          </span>
          <span id={SWITCH_DESCRIPTION_ID} className={styles.smallMuted}>
            {switchExplanation(role)}
          </span>
        </span>
      </label>
    </section>
  );
}
