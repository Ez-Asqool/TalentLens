"use client";

import { useEffect, useState } from "react";
import { Briefcase, Plus, RefreshCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/Button";
import { Skeleton } from "@/components/Skeleton";
import { StateBlock } from "@/components/StateBlock";
import { MAX_ROLES_PER_USER } from "@/lib/constants";
import { createMockRolesLoader, type MockScenario } from "../mockRoles";
import type { RoleSummary } from "../types";
import { CreateRoleAction } from "./CreateRoleAction";
import { RolesList } from "./RolesList";
import { RolesListSkeleton } from "./RolesListSkeleton";
import { RolesUsage } from "./RolesUsage";
import styles from "./RolesDashboard.module.css";

type LoadState =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "loaded"; roles: RoleSummary[] };

type RolesDashboardProps = {
  // MOCK: chooses the mock data until the roles API is connected (see mockRoles.ts).
  mockScenario: MockScenario;
};

// The roles dashboard (screen 5): the user's roles, newest first, and every state of the
// Spec 2 UI states table (S2-B1, S2-B3, S2-AC9, S2-AC27).
export function RolesDashboard({ mockScenario }: RolesDashboardProps) {
  const [loadRoles] = useState(() => createMockRolesLoader(mockScenario));
  const [loadState, setLoadState] = useState<LoadState>({ kind: "loading" });
  // Each "Try again" starts a new load attempt.
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let isCurrentAttempt = true;
    loadRoles().then(
      (roles) => {
        if (isCurrentAttempt) setLoadState({ kind: "loaded", roles });
      },
      () => {
        if (isCurrentAttempt) setLoadState({ kind: "error" });
      },
    );
    return () => {
      isCurrentAttempt = false;
    };
  }, [loadRoles, loadAttempt]);

  function retry() {
    setLoadState({ kind: "loading" });
    setLoadAttempt((attempt) => attempt + 1);
  }

  const roles = loadState.kind === "loaded" ? loadState.roles : [];
  const hasRoles = roles.length > 0;

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div className={styles.heading}>
          <h1 className={styles.title}>Roles</h1>
          {loadState.kind === "loading" && <Skeleton width="150px" height="14px" />}
          {loadState.kind === "loaded" && <RolesUsage roleCount={roles.length} />}
        </div>
        {hasRoles && <CreateRoleAction roleCount={roles.length} />}
      </div>

      {loadState.kind === "loading" && <RolesListSkeleton />}

      {loadState.kind === "error" && (
        <StateBlock
          icon={TriangleAlert}
          tone="error"
          title="Roles couldn’t be loaded"
          description="The connection was interrupted before your roles arrived. Nothing has been lost."
          isAlert
        >
          <Button variant="secondary" icon={RefreshCw} onClick={retry}>
            Try again
          </Button>
        </StateBlock>
      )}

      {loadState.kind === "loaded" && !hasRoles && (
        <StateBlock
          icon={Briefcase}
          tone="accent"
          title="Create your first role"
          description="A role holds your criteria and a public application link. Everyone who applies is evaluated against the same criteria."
          showRule
        >
          <Button variant="primary" icon={Plus} href="/roles/new">
            Create role
          </Button>
          <p className={styles.limitNote}>You can have up to {MAX_ROLES_PER_USER} roles.</p>
        </StateBlock>
      )}

      {hasRoles && <RolesList roles={roles} />}
    </div>
  );
}
