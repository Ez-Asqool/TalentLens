import type { ReactNode } from "react";
import { TopBar } from "@/components/TopBar";

// MOCK: replaced by the signed-in user's email from the Supabase session.
// Spec 1 session; email display comes from the dashboard design.
const MOCK_USER_EMAIL = "recruiter@example.com";

export default function RecruiterLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <TopBar email={MOCK_USER_EMAIL} />
      <main>{children}</main>
    </>
  );
}
