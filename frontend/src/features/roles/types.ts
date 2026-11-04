// The roles API (Spec 2), in the app's naming. api.ts maps the backend's snake_case fields.
// Status and the "N left" number are derived by the backend (S2-B1, S2-AC10).

export type RoleStatus = "accepting" | "disabled" | "full";

// One dashboard row (S2-B1).
export type RoleSummary = {
  id: string;
  title: string;
  createdAt: string;
  status: RoleStatus;
  candidateCount: number;
  maxApplications: number;
  // Only for an Accepting role with ROLE_NEARLY_FULL_REMAINING or fewer left; otherwise null.
  applicationsLeft: number | null;
  // The public link's token, for Copy link on the dashboard (S2-B20, D-68).
  publicToken: string;
};

export type CustomCriterion = {
  name: string;
  description: string;
};

// What the role form edits (S2 Input).
export type RoleContent = {
  title: string;
  description: string;
  requiredSkills: string[];
  preferredSkills: string[];
  minimumYears: number | null;
  customCriteria: CustomCriterion[];
  maxApplications: number;
};

// The role page and the edit form (S2 Output).
export type RoleDetail = RoleContent & {
  id: string;
  acceptingApplications: boolean;
  status: RoleStatus;
  candidateCount: number;
  publicToken: string;
  currentVersion: number;
  // Sent back with an edit, so a stale form is rejected (S2-B12).
  editRevision: number;
  createdAt: string;
};
