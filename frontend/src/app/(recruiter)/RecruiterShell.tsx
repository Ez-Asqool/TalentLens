"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { openRoleIdFrom } from "@/components/shellCurrentPlace";
import type { ShellRole, ShellRoles, ShellVersion } from "@/components/shellTypes";
import { ToastProvider } from "@/components/Toast";
import { ToastStackProvider } from "@/components/ToastStack";
import { RecruiterSession, type RecruiterAccount } from "@/features/auth/components/RecruiterSession";
import { listVersions } from "@/features/history/api";
import { listRoles } from "@/features/roles/api";
import { ROLE_STATUS_WORDS } from "@/features/roles/roleStatus";
import type { RoleSummary } from "@/features/roles/types";
import { SessionExpiredError } from "@/lib/api/errors";

function toShellRole(role: RoleSummary): ShellRole {
  return {
    id: role.id,
    title: role.title,
    mark: role.status === "disabled" ? "paused" : role.status,
    statusWord: ROLE_STATUS_WORDS[role.status],
  };
}

// The sidebar's roles (UI-B2). A reload keeps the list on screen; only a first load that fails
// shows "Roles couldn’t be loaded". The dashboard asks for the same list itself: two requests,
// accepted for V1 (architecture section 10).
function useShellRoles(reloadCount: number, retryCount: number) {
  const [roles, setRoles] = useState<ShellRoles>({ kind: "loading" });

  useEffect(() => {
    let isCurrent = true;
    listRoles().then(
      (summaries) => {
        if (isCurrent) setRoles({ kind: "loaded", roles: summaries.map(toShellRole) });
      },
      (error: unknown) => {
        // An expired session is already on its way to login (S1-E1).
        if (!isCurrent || error instanceof SessionExpiredError) return;
        setRoles((shown) => (shown.kind === "loaded" ? shown : { kind: "error" }));
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [reloadCount, retryCount]);

  return { roles, showLoading: () => setRoles({ kind: "loading" }) };
}

// The open role's versions, newest first. A failure, or a role that is not the user's, lists none.
function useOpenRoleVersions(roleId: string | null, reloadCount: number) {
  const [loaded, setLoaded] = useState<{ roleId: string; versions: ShellVersion[] } | null>(null);

  useEffect(() => {
    if (roleId === null) return;
    let isCurrent = true;
    listVersions(roleId).then(
      (list) => {
        const versions = list.versions.map(({ versionNumber, isCurrent: isCurrentVersion }) => ({
          versionNumber,
          isCurrent: isCurrentVersion,
        }));
        if (isCurrent) setLoaded({ roleId, versions });
      },
      () => {
        if (isCurrent) setLoaded({ roleId, versions: [] });
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [roleId, reloadCount]);

  return loaded !== null && loaded.roleId === roleId ? loaded.versions : [];
}

// Puts the shell's data together from the roles and history features, because shared code never
// imports a feature (architecture section 10, "Shared interface"). The two toast providers sit in
// the content: pages still on the old toast keep it until they move to the stack (Stage B).
function RecruiterShell({ account, children }: { account: RecruiterAccount; children: ReactNode }) {
  const pathname = usePathname();
  const [reloadCount, setReloadCount] = useState(0);
  const [retryCount, setRetryCount] = useState(0);
  const { roles, showLoading } = useShellRoles(reloadCount, retryCount);
  const versions = useOpenRoleVersions(openRoleIdFrom(pathname), reloadCount);

  const refresh = useCallback(() => setReloadCount((count) => count + 1), []);
  const retryRoles = useCallback(() => {
    showLoading();
    setRetryCount((count) => count + 1);
  }, [showLoading]);

  return (
    <AppShell account={account} roles={roles} versions={versions} onRetryRoles={retryRoles} onRefresh={refresh}>
      <ToastStackProvider>
        <ToastProvider>{children}</ToastProvider>
      </ToastStackProvider>
    </AppShell>
  );
}

// The session check first, with no shell (UI-B1), then the shell around the page. Client code,
// because the session check hands the signed-in account to a function.
export function RecruiterArea({ children }: { children: ReactNode }) {
  return <RecruiterSession>{(account) => <RecruiterShell account={account}>{children}</RecruiterShell>}</RecruiterSession>;
}
