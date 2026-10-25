import type { Metadata } from "next";
import { Suspense } from "react";
import { VersionDetailsPage } from "@/features/history/components/version/VersionDetailsPage";

export const metadata: Metadata = {
  title: "Version · TalentLens",
};

// One criteria version and its candidates (screen 13, Spec 6). The list reads its filters from the
// address (useSearchParams, so Suspense, as the Next.js docs require). The key gives each version
// its own page, so switching versions starts with an empty selection (S6-B10, Spec 7).
export default async function VersionRoute({ params }: PageProps<"/roles/[roleId]/history/[versionNumber]">) {
  const { roleId, versionNumber } = await params;
  return (
    <Suspense>
      <VersionDetailsPage key={versionNumber} roleId={roleId} versionParam={versionNumber} />
    </Suspense>
  );
}
