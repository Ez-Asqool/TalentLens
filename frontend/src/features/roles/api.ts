import { apiRequest } from "@/lib/api/request";
import type { CustomCriterion, RoleContent, RoleDetail, RoleStatus, RoleSummary } from "./types";

// The roles endpoints (Spec 2). The only place that knows the backend's field names.

type RoleSummaryBody = {
  id: string;
  title: string;
  created_at: string;
  status: RoleStatus;
  candidate_count: number;
  max_applications: number;
  applications_left: number | null;
  public_token: string;
};

type RoleContentBody = {
  title: string;
  description: string;
  required_skills: string[];
  preferred_skills: string[];
  minimum_years: number | null;
  custom_criteria: CustomCriterion[];
  max_applications: number;
};

type RoleDetailBody = RoleContentBody & {
  id: string;
  accepting_applications: boolean;
  status: RoleStatus;
  candidate_count: number;
  public_token: string;
  current_version: number;
  edit_revision: number;
  created_at: string;
};

function toRoleSummary(body: RoleSummaryBody): RoleSummary {
  return {
    id: body.id,
    title: body.title,
    createdAt: body.created_at,
    status: body.status,
    candidateCount: body.candidate_count,
    maxApplications: body.max_applications,
    applicationsLeft: body.applications_left,
    publicToken: body.public_token,
  };
}

function toRoleDetail(body: RoleDetailBody): RoleDetail {
  return {
    id: body.id,
    title: body.title,
    description: body.description,
    requiredSkills: body.required_skills,
    preferredSkills: body.preferred_skills,
    minimumYears: body.minimum_years,
    customCriteria: body.custom_criteria,
    maxApplications: body.max_applications,
    acceptingApplications: body.accepting_applications,
    status: body.status,
    candidateCount: body.candidate_count,
    publicToken: body.public_token,
    currentVersion: body.current_version,
    editRevision: body.edit_revision,
    createdAt: body.created_at,
  };
}

function toContentBody(content: RoleContent): RoleContentBody {
  return {
    title: content.title,
    description: content.description,
    required_skills: content.requiredSkills,
    preferred_skills: content.preferredSkills,
    minimum_years: content.minimumYears,
    custom_criteria: content.customCriteria,
    max_applications: content.maxApplications,
  };
}

function rolePath(roleId: string): string {
  return `/roles/${encodeURIComponent(roleId)}`;
}

export async function listRoles(): Promise<RoleSummary[]> {
  const body = await apiRequest<{ roles: RoleSummaryBody[] }>("/roles");
  return body.roles.map(toRoleSummary);
}

export async function getRole(roleId: string): Promise<RoleDetail> {
  return toRoleDetail(await apiRequest<RoleDetailBody>(rolePath(roleId)));
}

export async function createRole(content: RoleContent): Promise<RoleDetail> {
  const body = await apiRequest<RoleDetailBody>("/roles", {
    method: "POST",
    body: toContentBody(content),
  });
  return toRoleDetail(body);
}

export async function updateRole(
  roleId: string,
  content: RoleContent,
  editRevision: number,
): Promise<RoleDetail> {
  const body = await apiRequest<RoleDetailBody>(rolePath(roleId), {
    method: "PUT",
    body: { ...toContentBody(content), edit_revision: editRevision },
  });
  return toRoleDetail(body);
}

export async function setAcceptingApplications(
  roleId: string,
  acceptingApplications: boolean,
): Promise<RoleDetail> {
  const body = await apiRequest<RoleDetailBody>(`${rolePath(roleId)}/accepting-applications`, {
    method: "PUT",
    body: { accepting_applications: acceptingApplications },
  });
  return toRoleDetail(body);
}

export async function regeneratePublicToken(roleId: string): Promise<RoleDetail> {
  const body = await apiRequest<RoleDetailBody>(`${rolePath(roleId)}/public-token`, {
    method: "POST",
  });
  return toRoleDetail(body);
}

// Returns how many candidates were deleted with the role (S2-B10).
export async function deleteRole(roleId: string): Promise<number> {
  const body = await apiRequest<{ deleted_candidates: number }>(rolePath(roleId), {
    method: "DELETE",
  });
  return body.deleted_candidates;
}
