import { CirclePause, DoorOpen, Users, type LucideIcon } from "lucide-react";
import { StatusLabel } from "@/components/StatusLabel";
import { ROLE_STATUS_WORDS } from "../roleStatus";
import type { RoleStatus } from "../types";

const STATUS_APPEARANCE: Record<RoleStatus, { icon: LucideIcon; tone: "default" | "muted" | "brass" }> = {
  accepting: { icon: DoorOpen, tone: "default" },
  disabled: { icon: CirclePause, tone: "muted" },
  full: { icon: Users, tone: "brass" },
};

export function RoleStatusLabel({ status }: { status: RoleStatus }) {
  const { icon, tone } = STATUS_APPEARANCE[status];
  return <StatusLabel icon={icon} tone={tone} word={ROLE_STATUS_WORDS[status]} />;
}
