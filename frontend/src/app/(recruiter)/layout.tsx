import type { ReactNode } from "react";
import { RecruiterArea } from "./RecruiterShell";

// Every recruiter page needs a session (S1-B5). The session check is shown without the shell;
// once signed in, every page is inside the app shell (UI-B1, D-71). The toasts live in the
// shell, so they survive a page change.
export default function RecruiterLayout({ children }: { children: ReactNode }) {
  return <RecruiterArea>{children}</RecruiterArea>;
}
