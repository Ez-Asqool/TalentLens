import { RefreshCw, TriangleAlert } from "lucide-react";
import { Button } from "./Button";
import { StateBlock } from "./StateBlock";

// "Something went wrong": a page that threw while it rendered (NFR-26, UI-AC1; copy, icon, and
// buttons from docs/design/System Pages.dc.html, "unexpected"). It never shows the error itself.
// Its title is the page's one h1 (UI-B10).
export function UnexpectedErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <StateBlock
      icon={TriangleAlert}
      tone="error"
      title="Something went wrong"
      description="This page couldn’t be loaded. Nothing you’ve saved has been lost."
      isAlert
      isPageHeading
    >
      <Button variant="primary" icon={RefreshCw} onClick={onRetry} hasTabletTouchTarget>
        Try again
      </Button>
      <Button variant="text" href="/roles" hasTabletTouchTarget>
        Go to Roles
      </Button>
    </StateBlock>
  );
}
