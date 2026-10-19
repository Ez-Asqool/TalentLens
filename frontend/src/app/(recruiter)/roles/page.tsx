import type { Metadata } from "next";
import { RolesDashboard } from "@/features/roles/components/RolesDashboard";

export const metadata: Metadata = {
  title: "Roles · TalentLens",
};

export default function RolesPage() {
  return <RolesDashboard />;
}
