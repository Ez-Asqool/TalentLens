import { ArrowLeft, MapPinOff, SearchX } from "lucide-react";
import { StateBlock } from "./StateBlock";
import { useHideShellPlace } from "./ShellContext";

// The page-level Not found blocks (D-87). Each title is the page's one h1 (UI-B10), and the
// not-found pages mark nothing in the sidebar (UI-B5).

// "Page not found": an address that matches no page (screen 14, CR-14; copy from
// docs/design/System Pages.dc.html). The only block with map-pin-off.
export function PageNotFound() {
  useHideShellPlace();
  return (
    <StateBlock
      level="page"
      icon={MapPinOff}
      tone="accent"
      title="Page not found"
      description="There’s no page at this address. The link may be incomplete, or the page may have been removed."
      action={{ label: "Go to Roles", href: "/roles" }}
    />
  );
}

// "Role not found" for every page under a role: the role page, Edit role, the candidate list,
// History, and Version details. A missing role and someone else's look the same (S1-B6, S2-B11,
// S4-AC8, S6-B15).
export function RoleNotFound() {
  useHideShellPlace();
  return (
    <StateBlock
      level="page"
      icon={SearchX}
      tone="accent"
      title="Role not found"
      description="This role doesn’t exist, or you don’t have access to it."
      action={{ label: "Back to roles", icon: ArrowLeft, href: "/roles" }}
    />
  );
}

// Also for one deleted in another tab (S4-E2, S4-E23). The button keeps the list's filters
// (UI-B6 allows it). A missing evaluation has its own "Evaluation not found" on the evaluation
// page (S6-B15).
export function CandidateNotFound({ listHref }: { listHref: string }) {
  useHideShellPlace();
  return (
    <StateBlock
      level="page"
      icon={SearchX}
      tone="accent"
      title="Candidate not found"
      description="This candidate doesn’t exist, or you don’t have access to it."
      action={{ label: "Back to candidates", icon: ArrowLeft, href: listHref }}
    />
  );
}
