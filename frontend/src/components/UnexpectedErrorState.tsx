import { RefreshCw, TriangleAlert } from "lucide-react";
import { Button } from "./Button";
import { StateBlock } from "./StateBlock";

type UnexpectedErrorStateProps = {
  onRetry: () => void;
  // Only inside the recruiter area: outside it (the root error page) the session or the shell may
  // be what failed, and a candidate on a public page must not be sent to Log in (owner decision,
  // 2026-11-12).
  hasRolesLink?: boolean;
};

// "Something went wrong": a page that threw while it rendered (NFR-26, UI-AC1; copy, icon, and
// buttons from docs/design/System Pages.dc.html, "unexpected"). It never shows the error itself.
// Its title is the page's one h1 (UI-B10).
export function UnexpectedErrorState({ onRetry, hasRolesLink = false }: UnexpectedErrorStateProps) {
  return (
    <StateBlock
      level="page"
      icon={TriangleAlert}
      tone="error"
      title="Something went wrong"
      description="This page couldn’t be loaded. Nothing you’ve saved has been lost."
      isAlert
      action={{ label: "Try again", icon: RefreshCw, onClick: onRetry }}
    >
      {hasRolesLink && (
        <Button variant="text" href="/roles" hasTabletTouchTarget>
          Go to Roles
        </Button>
      )}
    </StateBlock>
  );
}
