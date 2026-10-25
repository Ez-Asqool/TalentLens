// The addresses of the History screens (architecture.md section 11) and the version number check.

// ASCII digits only, like the backend's router.
const WHOLE_NUMBER = /^[0-9]+$/;
const FIRST_VERSION = 1;
// The largest value of the database's integer column; a larger number names no version.
const LARGEST_VERSION_NUMBER = 2 ** 31 - 1;

// A version number in the address that is not a whole number of at least 1 names no version: the
// page shows Not found without asking the backend (S6-E9).
export function parseVersionNumber(raw: string): number | null {
  if (!WHOLE_NUMBER.test(raw)) return null;
  const versionNumber = Number(raw);
  if (versionNumber < FIRST_VERSION || versionNumber > LARGEST_VERSION_NUMBER) return null;
  return versionNumber;
}

export function historyHref(roleId: string): string {
  return `/roles/${roleId}/history`;
}

export function versionHref(roleId: string, versionNumber: number): string {
  return `${historyHref(roleId)}/${versionNumber}`;
}

export function candidateHref(roleId: string, candidateId: string): string {
  return `/roles/${roleId}/candidates/${candidateId}`;
}

export function evaluationHref(roleId: string, candidateId: string, evaluationId: string): string {
  return `${candidateHref(roleId, candidateId)}/evaluations/${evaluationId}`;
}
