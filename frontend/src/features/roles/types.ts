// One role as the dashboard shows it (S2-B1). Field names are provisional until the Spec 2
// API response schema exists; the status and the "N left" note are derived, never sent.
export type RoleSummary = {
  id: string;
  title: string;
  createdAt: string;
  acceptingApplications: boolean;
  applicationCount: number;
  maxApplications: number;
};

export type RoleStatus = "accepting" | "disabled" | "full";
