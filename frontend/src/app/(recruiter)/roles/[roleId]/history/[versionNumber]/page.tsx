import type { Metadata } from "next";
import { Suspense } from "react";
import { VersionDetailsWithComparison } from "./VersionDetailsWithComparison";

export const metadata: Metadata = {
  title: "Version · TalentLens",
};

// One criteria version, its candidates, and their comparison (screen 13, Specs 6 and 7). The list
// reads its filters from the address (useSearchParams, so Suspense, as the Next.js docs require).
// The key gives each version its own page, so switching versions starts with an empty selection
// (S7-B4, S7-AC5).
export default async function VersionRoute({ params }: PageProps<"/roles/[roleId]/history/[versionNumber]">) {
  const { roleId, versionNumber } = await params;
  return (
    <Suspense>
      <VersionDetailsWithComparison key={versionNumber} roleId={roleId} versionParam={versionNumber} />
    </Suspense>
  );
}
