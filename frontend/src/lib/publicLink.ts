// The public link candidates open (S2-B6). The app's own origin, so it works on every host.
// Used by the role page (Spec 2) and the empty candidate list (S4-E1).
export function publicLinkFor(token: string): string {
  return `${window.location.origin}/apply/${token}`;
}
