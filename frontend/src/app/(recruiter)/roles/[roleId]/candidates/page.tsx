import type { Metadata } from "next";
import { Suspense } from "react";
import { CandidateListPage } from "@/features/candidates/components/list/CandidateListPage";

export const metadata: Metadata = {
  title: "Candidates · TalentLens",
};

// The list reads its filters from the address, so it renders in the browser (Suspense, as the
// Next.js docs require for useSearchParams).
export default async function CandidatesRoute({ params }: PageProps<"/roles/[roleId]/candidates">) {
  const { roleId } = await params;
  return (
    <Suspense>
      <CandidateListPage roleId={roleId} />
    </Suspense>
  );
}
