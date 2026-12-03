import { ArrowLeft, MapPinOff, SearchX } from "lucide-react";
import { Button } from "./Button";
import { StateBlock } from "./StateBlock";
import { useHideShellPlace } from "./ShellContext";

// "Page not found": an address that matches no page (screen 14, CR-14; copy from
// docs/design/System Pages.dc.html). Its title is the page's one h1 (UI-B10).
export function PageNotFound() {
  useHideShellPlace();
  return (
    <StateBlock
      icon={MapPinOff}
      tone="accent"
      title="Page not found"
      description="There’s no page at this address. The link may be incomplete, or the page may have been removed."
      isPageHeading
    >
      <Button variant="primary" href="/roles" hasTabletTouchTarget>
        Go to Roles
      </Button>
    </StateBlock>
  );
}

// The Not found pages of the screens under a role (Specs 4 and 6). A missing resource and someone
// else's look the same (S1-B6, S4-B11, S6-B15).

export function RoleNotFound() {
  useHideShellPlace();
  return (
    <StateBlock
      icon={SearchX}
      tone="muted"
      title="Role not found"
      description="This role doesn’t exist, or you don’t have access to it."
      showRule
      isPageHeading
      isPlain
    >
      <Button variant="primary" icon={ArrowLeft} href="/roles" hasTabletTouchTarget>
        Back to roles
      </Button>
    </StateBlock>
  );
}

// Also for one deleted in another tab (S4-E2, S4-E23). A missing evaluation has its own
// "Evaluation not found" on the evaluation page (S6-B15).
export function CandidateNotFound({ listHref }: { listHref: string }) {
  useHideShellPlace();
  return (
    <StateBlock
      icon={SearchX}
      tone="muted"
      title="Candidate not found"
      description="This candidate doesn’t exist, or you don’t have access to it."
      showRule
      isPageHeading
      isPlain
    >
      <Button variant="primary" icon={ArrowLeft} href={listHref} hasTabletTouchTarget>
        Back to candidates
      </Button>
    </StateBlock>
  );
}
