import { apiRequest } from "@/lib/api/request";

// The endpoint of Spec 5 (architecture.md section 4). The latest evaluation itself comes with the
// candidate details (Spec 4 endpoint, read by the details page).

// Answers 202 with no body; the worker evaluates in the background (S5-B11). Errors:
// evaluation_running (409), evaluation_limit_reached (409), not_found (404).
export async function reEvaluate(roleId: string, candidateId: string): Promise<void> {
  await apiRequest<void>(
    `/roles/${encodeURIComponent(roleId)}/candidates/${encodeURIComponent(candidateId)}/re-evaluate`,
    { method: "POST" },
  );
}
