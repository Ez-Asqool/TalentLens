import type { Metadata } from "next";
import { RoleForm } from "@/features/roles/components/form/RoleForm";

export const metadata: Metadata = {
  title: "Create role · TalentLens",
};

export default function CreateRolePage() {
  return <RoleForm mode="create" />;
}
