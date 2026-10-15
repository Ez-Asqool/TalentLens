import type { ReactNode } from "react";
import { RecruiterSession } from "@/features/auth/components/RecruiterSession";

// Every recruiter page needs a session (S1-B5); the top bar shows the signed-in user.
export default function RecruiterLayout({ children }: { children: ReactNode }) {
  return <RecruiterSession>{children}</RecruiterSession>;
}
