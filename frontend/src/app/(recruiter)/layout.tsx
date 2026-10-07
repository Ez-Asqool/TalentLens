import type { ReactNode } from "react";
import { TopBar } from "@/components/TopBar";

// MOCK: replaced by the signed-in user's email from the Supabase session (Spec 1, S1-B4).
const MOCK_USER_EMAIL = "amara.osei@northwind.studio";

export default function RecruiterLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <TopBar email={MOCK_USER_EMAIL} />
      <main>{children}</main>
    </>
  );
}
