import { CirclePause, Inbox, Users, type LucideIcon } from "lucide-react";
import { StatusLabel, type StatusTone } from "@/components/StatusLabel";
import { ROLE_STATUS_WORDS } from "../roleStatus";
import type { RoleStatus } from "../types";

// One hue per status (the design's "Role status"): Accepting green, Paused stone, Full brass.
const STATUS_APPEARANCE: Record<RoleStatus, { icon: LucideIcon; tone: StatusTone }> = {
  accepting: { icon: Inbox, tone: "success" },
  disabled: { icon: CirclePause, tone: "stone" },
  full: { icon: Users, tone: "brass" },
};

export function RoleStatusLabel({ status }: { status: RoleStatus }) {
  const { icon, tone } = STATUS_APPEARANCE[status];
  return <StatusLabel icon={icon} tone={tone} word={ROLE_STATUS_WORDS[status]} />;
}
