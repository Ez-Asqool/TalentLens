"use client";

import { useCallback } from "react";
import { useLoader } from "@/lib/useLoader";
import { getRole } from "../../api";
import { RoleLoadError, RoleNotFound, RolePageSkeleton } from "../page/RoleStates";
import pageStyles from "../page/RolePage.module.css";
import { RoleForm } from "./RoleForm";

// Edit role (screen 7): loads the role, then the form with its values and edit revision.
export function EditRoleScreen({ roleId }: { roleId: string }) {
  const loadRole = useCallback(() => getRole(roleId), [roleId]);
  const { state, retry, markNotFound } = useLoader(loadRole);

  if (state.kind === "loaded") {
    return <RoleForm mode="edit" role={state.data} onRoleMissing={markNotFound} />;
  }
  return (
    <div className={pageStyles.page}>
      {state.kind === "loading" && <RolePageSkeleton />}
      {state.kind === "error" && <RoleLoadError onRetry={retry} />}
      {state.kind === "notFound" && <RoleNotFound />}
    </div>
  );
}
