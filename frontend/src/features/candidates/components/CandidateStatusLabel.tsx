import { CircleCheck, TriangleAlert } from "lucide-react";
import { StatusLabel } from "@/components/StatusLabel";
import { STATUS_WORDS } from "../labels";
import type { CandidateStatus } from "../types";

// Word and marker always together (NFR-24). Processing pulses: the work is still running.
export function CandidateStatusLabel({ status }: { status: CandidateStatus }) {
  if (status === "processing") return <StatusLabel icon="pulse" tone="plain" word={STATUS_WORDS.processing} />;
  if (status === "failed") return <StatusLabel icon={TriangleAlert} tone="error" word={STATUS_WORDS.failed} />;
  return <StatusLabel icon={CircleCheck} tone="plain" word={STATUS_WORDS.evaluated} />;
}
