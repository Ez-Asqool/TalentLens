import type { Metadata } from "next";
import { RolePage } from "@/features/roles/components/page/RolePage";

export const metadata: Metadata = {
  title: "Role · TalentLens",
};

export default async function RoleRoute({ params }: PageProps<"/roles/[roleId]">) {
  const { roleId } = await params;
  return <RolePage roleId={roleId} />;
}
