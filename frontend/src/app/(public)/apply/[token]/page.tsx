import type { Metadata } from "next";
import { PublicApplicationPage } from "@/features/applications/components/PublicApplicationPage";

// The public application page (Spec 3), outside the recruiter shell: no session, no guard. The
// tab title is "Apply" in every state, and the role title is never in the metadata. The page is
// not meant to be found through search engines: only people with the link apply.
export const metadata: Metadata = {
  title: "Apply",
  robots: { index: false, follow: false },
};

export default async function ApplyPage({ params }: PageProps<"/apply/[token]">) {
  const { token } = await params;
  return <PublicApplicationPage token={token} />;
}
