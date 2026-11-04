"use client";

import { LoadingTitle, PageHeader } from "@/components/PageHeader";
import { useHideShellPlace, useShellAccount } from "@/components/ShellContext";
import { useLoader } from "@/lib/useLoader";
import { listRoles } from "../api";
import { greetingFor } from "../greeting";
import { summarizeRoles } from "../summary";
import type { RoleSummary } from "../types";
import { useCopyRoleLink } from "../useCopyRoleLink";
import { CreateRoleAction } from "./CreateRoleAction";
import { RolesList } from "./RolesList";
import { RolesListSkeleton } from "./RolesListSkeleton";
import { RolesEmpty, RolesError } from "./RolesStates";
import { RolesUsage } from "./RolesUsage";
import { SummaryCards } from "./SummaryCards";
import styles from "./RolesDashboard.module.css";

type DashboardView = "loading" | "error" | "empty" | "roles";

function dashboardView(kind: string, roles: RoleSummary[]): DashboardView {
  if (kind === "loading") return "loading";
  // The list has no "not found" case; any failure is the error state.
  if (kind !== "loaded") return "error";
  return roles.length === 0 ? "empty" : "roles";
}

// The roles dashboard (screen 5, Roles Dashboard.dc.html): the greeting (S1-B18), the summary
// cards (S2-B19), the roles newest first with Copy link (S2-B1, S2-B20), and every state of the
// Spec 2 UI states table. Each state has one h1 (UI-B10).
export function RolesDashboard() {
  const { state: loadState, retry } = useLoader(listRoles);
  const { fullName } = useShellAccount();
  const copyLink = useCopyRoleLink();

  const roles = loadState.kind === "loaded" ? loadState.data : [];
  const view = dashboardView(loadState.kind, roles);
  useHideShellPlace(view === "error");

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div className={styles.heading}>
          <div className={styles.title}>
            {view === "loading" ? <GreetingSkeleton /> : <PageHeader title={greetingFor(new Date(), fullName)} />}
          </div>
          {view === "loading" && <span aria-hidden="true" className={`tl-skeleton ${styles.usageSkeleton}`} />}
          {(view === "roles" || view === "empty") && (
            <div className={styles.usage}>
              <RolesUsage roleCount={roles.length} />
            </div>
          )}
        </div>
        {/* While loading the count is unknown; the button is shown as the design does. */}
        {(view === "loading" || view === "roles") && <CreateRoleAction roleCount={roles.length} />}
      </div>

      {view === "loading" && <SummaryCards summary={null} />}
      {view === "roles" && <SummaryCards summary={summarizeRoles(roles)} />}

      {view === "loading" && <RolesListSkeleton />}
      {view === "roles" && <RolesList roles={roles} onCopyLink={copyLink} />}
      {view === "empty" && <RolesEmpty />}
      {view === "error" && <RolesError onRetry={retry} />}
    </div>
  );
}

// The busy h1 while the roles load, with the greeting's skeleton line beside it (UI-B10).
function GreetingSkeleton() {
  return (
    <div className={styles.greetingLoading}>
      <LoadingTitle>Loading</LoadingTitle>
      <span aria-hidden="true" className={`tl-skeleton ${styles.greetingSkeleton}`} />
    </div>
  );
}
