import type { Metadata } from "next";
import { VersionsListPage } from "@/features/history/components/versions/VersionsListPage";

export const metadata: Metadata = {
  title: "History · TalentLens",
};

// The criteria versions of a role (screen 12, Spec 6).
export default async function HistoryRoute({ params }: PageProps<"/roles/[roleId]/history">) {
  const { roleId } = await params;
  return <VersionsListPage roleId={roleId} />;
}
