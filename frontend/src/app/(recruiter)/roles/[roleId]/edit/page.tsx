import type { Metadata } from "next";
import { EditRoleScreen } from "@/features/roles/components/form/EditRoleScreen";

export const metadata: Metadata = {
  title: "Edit role · TalentLens",
};

export default async function EditRoleRoute({ params }: PageProps<"/roles/[roleId]/edit">) {
  const { roleId } = await params;
  // The key starts a fresh form when the address changes to another role.
  return <EditRoleScreen key={roleId} roleId={roleId} />;
}
