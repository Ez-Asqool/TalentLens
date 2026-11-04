"use client";

import { useCallback } from "react";
import { useShowToast } from "@/components/ToastStack";
import { publicLinkFor } from "@/lib/publicLink";
import type { RoleSummary } from "./types";

// Copy link on a dashboard row (S2-B20, D-68). Only an Accepting role's link is copied; a Paused
// or Full role copies nothing and says why, so a closed link is never shared by mistake.
export function useCopyRoleLink(): (role: RoleSummary) => Promise<void> {
  const showToast = useShowToast();

  return useCallback(
    async (role: RoleSummary) => {
      if (role.status === "disabled") {
        showToast({
          kind: "paused",
          title: `${role.title} isn’t accepting applications`,
          body: "Its link is turned off, so nothing was copied. You can turn it on from the role page.",
        });
        return;
      }
      if (role.status === "full") {
        showToast({
          kind: "full",
          title: `${role.title} is full`,
          body: `It reached its maximum of ${role.maxApplications} applications, so nothing was copied. You can raise the maximum in Edit role.`,
        });
        return;
      }

      // The same link as the role page builds (S2-B6).
      const link = publicLinkFor(role.publicToken);
      try {
        await navigator.clipboard.writeText(link);
        showToast({ kind: "success", title: "Link copied", body: link });
      } catch {
        // Blocked by the browser (permissions, insecure page). Not in the design; owner-approved copy.
        showToast({ kind: "error", title: "Couldn’t copy the link", body: "Open the role to copy it from its page." });
      }
    },
    [showToast],
  );
}
