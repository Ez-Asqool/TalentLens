import { CircleCheck, TriangleAlert } from "lucide-react";
import type { SelectOption } from "@/components/Select";
import { StatusLabel } from "@/components/StatusLabel";
import { STATUS_WORDS } from "../labels";
import type { CandidateStatus } from "../types";

// Word and marker always together (NFR-24). Processing pulses: the work is still running.
export function CandidateStatusLabel({ status }: { status: CandidateStatus }) {
  if (status === "processing") return <StatusLabel icon="pulse" tone="plain" word={STATUS_WORDS.processing} />;
  if (status === "failed") return <StatusLabel icon={TriangleAlert} tone="error" word={STATUS_WORDS.failed} />;
  return <StatusLabel icon={CircleCheck} tone="plain" word={STATUS_WORDS.evaluated} />;
}

// The Status options of the candidate filters show the same labels as the list (UI-B12).
export const STATUS_OPTIONS: SelectOption[] = (Object.keys(STATUS_WORDS) as CandidateStatus[]).map((status) => ({
  value: status,
  label: STATUS_WORDS[status],
  display: <CandidateStatusLabel status={status} />,
}));
