// Which sidebar item marks the current place for screen readers, and with which aria-current
// value (UI-B5, D-71). Worked out from the address only; the not-found and error states hide
// the mark through the shell context (useHideShellPlace), because the address cannot tell them.

export type CurrentValue = "page" | "true";

// A sidebar item: "roles", "new-role", "role:{id}", "candidates", "history", "version:{n}".
export type ShellItemKey = string;

export type CurrentMark = { key: ShellItemKey; value: CurrentValue };

// The place the address names, before the sidebar knows which versions it lists.
type AddressPlace =
  | { kind: "item"; mark: CurrentMark }
  | { kind: "version"; versionNumber: number };

const VERSION_NUMBER = /^[1-9]\d*$/;

export const ROLES_ITEM = "roles";
export const NEW_ROLE_ITEM = "new-role";
export const CANDIDATES_ITEM = "candidates";
export const HISTORY_ITEM = "history";

export function roleItemKey(roleId: string): ShellItemKey {
  return `role:${roleId}`;
}

export function versionItemKey(versionNumber: number): ShellItemKey {
  return `version:${versionNumber}`;
}

function segmentsOf(pathname: string): string[] {
  return pathname.split("/").filter(Boolean);
}

// The role the address is under, which the sidebar opens (UI-B2). Create role is not a role.
export function openRoleIdFrom(pathname: string): string | null {
  const [section, roleId] = segmentsOf(pathname);
  if (section !== "roles" || roleId === undefined || roleId === "new") return null;
  return roleId;
}

function item(key: ShellItemKey, value: CurrentValue): AddressPlace {
  return { kind: "item", mark: { key, value } };
}

// The places under /roles/{id}/...
function placeUnderRole(roleId: string, rest: string[]): AddressPlace | null {
  const [area, child, grandchild, leaf] = rest;
  if (area === undefined) return item(roleItemKey(roleId), "page");
  if (area === "edit" && child === undefined) return item(roleItemKey(roleId), "true");
  if (area === "candidates") {
    if (child === undefined) return item(CANDIDATES_ITEM, "page");
    // Candidate details, and one of its past evaluations (UI-B5).
    if (grandchild === undefined) return item(CANDIDATES_ITEM, "true");
    if (grandchild === "evaluations" && leaf !== undefined && rest.length === 4) return item(CANDIDATES_ITEM, "true");
    return null;
  }
  if (area === "history") {
    if (child === undefined) return item(HISTORY_ITEM, "page");
    if (VERSION_NUMBER.test(child) && grandchild === undefined) {
      return { kind: "version", versionNumber: Number(child) };
    }
  }
  return null;
}

function addressPlace(pathname: string): AddressPlace | null {
  const [section, roleId, ...rest] = segmentsOf(pathname);
  if (section !== "roles") return null;
  if (roleId === undefined) return item(ROLES_ITEM, "page");
  if (roleId === "new") return rest.length === 0 ? item(NEW_ROLE_ITEM, "page") : null;
  return placeUnderRole(roleId, rest);
}

// listedVersionNumbers: the versions the sidebar shows right now (none on the rail). A version
// that is not listed marks History as "true" instead (owner decision, Day 18 step 4).
export function currentMarkFor(pathname: string, listedVersionNumbers: readonly number[]): CurrentMark | null {
  const place = addressPlace(pathname);
  if (place === null) return null;
  if (place.kind === "item") return place.mark;
  if (listedVersionNumbers.includes(place.versionNumber)) {
    return { key: versionItemKey(place.versionNumber), value: "page" };
  }
  return { key: HISTORY_ITEM, value: "true" };
}
