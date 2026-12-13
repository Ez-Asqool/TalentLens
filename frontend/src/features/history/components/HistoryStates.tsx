"use client";

import { ArrowLeft, RefreshCw, SearchX, TriangleAlert } from "lucide-react";
import { useHideShellPlace } from "@/components/ShellContext";
import { StateBlock } from "@/components/StateBlock";
import { historyHref } from "../addresses";

// The page and area state blocks of the History pages (docs/design/History Versions.dc.html,
// Version Details.dc.html, D-87). Each page state has exactly one h1 (UI-B10): the Page Header's,
// the hidden busy h1 while loading, or a page-level block's. "Role not found" is the shared
// RoleNotFound. The error and not-found pages mark nothing in the sidebar (UI-B5).

// "Version not found" (S6-E9, design frame "Version details · Version not found"): the role is the
// user's but the version is not there, or the address names no version. The button inside the
// block is kept by UI-B6.
export function VersionNotFound({ roleId }: { roleId: string }) {
  useHideShellPlace();
  return (
    <StateBlock
      level="page"
      icon={SearchX}
      tone="accent"
      title="Version not found"
      description="This version doesn’t exist, or you don’t have access to this role."
      action={{ label: "Back to history", icon: ArrowLeft, href: historyHref(roleId) }}
    />
  );
}

// "History couldn’t be loaded" (S6-E14): under the Page Header, so an area-level block.
export function VersionsLoadError({ onRetry }: { onRetry: () => void }) {
  useHideShellPlace();
  return (
    <StateBlock
      level="area"
      icon={TriangleAlert}
      tone="error"
      title="History couldn’t be loaded"
      description="The connection was interrupted before the versions arrived. Nothing has been lost."
      isAlert
      action={{ label: "Try again", icon: RefreshCw, onClick: onRetry }}
    />
  );
}

// The version itself failed (S6-E15): the block is the page's only content, so a page-level
// block. The title is the spec's "Version couldn’t be loaded", not the design's "This version
// couldn’t be loaded" (owner decision).
export function VersionLoadError({ onRetry }: { onRetry: () => void }) {
  useHideShellPlace();
  return (
    <StateBlock
      level="page"
      icon={TriangleAlert}
      tone="error"
      title="Version couldn’t be loaded"
      description="The connection was interrupted before the version arrived. Nothing has been lost."
      isAlert
      action={{ label: "Try again", icon: RefreshCw, onClick: onRetry }}
    />
  );
}
