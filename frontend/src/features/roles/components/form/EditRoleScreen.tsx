"use client";

import { useCallback } from "react";
import { RoleNotFound } from "@/components/NotFoundStates";
import { LoadingTitle } from "@/components/PageHeader";
import { useLoader } from "@/lib/useLoader";
import { getRole } from "../../api";
import { RoleLoadError, RolePageSkeleton } from "../page/RoleStates";
import pageStyles from "../page/RolePage.module.css";
import { RoleForm } from "./RoleForm";

// Edit role (screen 7): loads the role, then the form with its values and edit revision. Each
// state has exactly one h1 (UI-B10): hidden while loading and on the load error, whose block
// title is an h2; the Not found block has its own.
export function EditRoleScreen({ roleId }: { roleId: string }) {
  const loadRole = useCallback(() => getRole(roleId), [roleId]);
  const { state, retry, markNotFound } = useLoader(loadRole);

  if (state.kind === "loaded") {
    return <RoleForm mode="edit" role={state.data} onRoleMissing={markNotFound} />;
  }
  return (
    <div className={pageStyles.page}>
      {state.kind === "loading" && (
        <>
          <LoadingTitle>Loading role</LoadingTitle>
          <RolePageSkeleton />
        </>
      )}
      {state.kind === "error" && (
        <>
          <h1 className="visually-hidden">Edit role</h1>
          <RoleLoadError onRetry={retry} />
        </>
      )}
      {state.kind === "notFound" && <RoleNotFound />}
    </div>
  );
}
