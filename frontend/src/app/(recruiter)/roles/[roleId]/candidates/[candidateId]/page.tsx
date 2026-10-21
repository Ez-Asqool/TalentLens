import type { Metadata } from "next";
import { Suspense } from "react";
import { CandidateDetailsPage } from "@/features/candidates/components/details/CandidateDetailsPage";

export const metadata: Metadata = {
  title: "Candidate · TalentLens",
};

// The address carries the list's filters, sort, and page for the way back (useSearchParams, so
// Suspense, as the Next.js docs require).
export default async function CandidateRoute({ params }: PageProps<"/roles/[roleId]/candidates/[candidateId]">) {
  const { roleId, candidateId } = await params;
  return (
    <Suspense>
      <CandidateDetailsPage roleId={roleId} candidateId={candidateId} />
    </Suspense>
  );
}
