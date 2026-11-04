import { ArrowLeft, SearchX } from "lucide-react";
import { Button } from "./Button";
import { StateBlock } from "./StateBlock";
import { useHideShellPlace } from "./ShellContext";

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

// Also for one deleted in another tab (S4-E2, S4-E23) and a missing evaluation (S6-B15).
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
