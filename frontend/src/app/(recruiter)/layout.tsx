import type { ReactNode } from "react";
import { ToastProvider } from "@/components/Toast";
import { RecruiterSession } from "@/features/auth/components/RecruiterSession";

// Every recruiter page needs a session (S1-B5); the top bar shows the signed-in user. Toasts
// live here so they survive a page change.
export default function RecruiterLayout({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <RecruiterSession>{children}</RecruiterSession>
    </ToastProvider>
  );
}
