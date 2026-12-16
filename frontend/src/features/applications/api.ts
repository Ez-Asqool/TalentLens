import { publicGetJson, publicPostForm } from "@/lib/api/publicRequest";

// The public application endpoints (Spec 3). No session: a candidate has no account.

export type PublicRole = {
  title: string;
  description: string;
};

export type Application = {
  name: string;
  email: string;
  cv: File;
  // The hidden honeypot checkbox as a string: "" for every person, who leaves it unticked (S3-B2).
  honeypot: string;
};

// The honeypot field (S3-B2), a hidden checkbox. People never see or tick it, so it is sent as "";
// a bot that ticks the page's boxes sends HONEYPOT_TICKED_VALUE and gets a success answer that
// stores nothing. It is a checkbox because autofill filled the hidden text field in production,
// first as "website", then still as "tl_ref_7" (D-91, D-92); autofill fills text, it does not tick
// boxes. The name must stay neutral, with no word that autofill recognizes (url, website,
// company, address, phone, name, email, comment). Same name as HONEYPOT_FIELD in the backend
// service, which discards any value that is not blank.
export const HONEYPOT_FIELD = "tl_ref_7";
export const HONEYPOT_TICKED_VALUE = "1";

// Always a string, so the field is always sent: "" when unticked.
export function honeypotValue(isTicked: boolean): string {
  return isTicked ? HONEYPOT_TICKED_VALUE : "";
}
// The backend accepts consent only as this exact value.
const CONSENT_GIVEN = "true";

function applicationsPath(token: string): string {
  return `/public/roles/${encodeURIComponent(token)}`;
}

// A closed link answers 404 role_closed, read by the page as "not found" (the closed page).
export function getPublicRole(token: string): Promise<PublicRole> {
  return publicGetJson<PublicRole>(applicationsPath(token));
}

// The text fields come before the file: the backend reads the body as a stream and checks the
// honeypot and fields before the file (architecture.md sections 6 and 9).
export function applicationForm(application: Application): FormData {
  const form = new FormData();
  form.append("name", application.name);
  form.append("email", application.email);
  form.append("consent", CONSENT_GIVEN);
  form.append(HONEYPOT_FIELD, application.honeypot);
  form.append("cv", application.cv, application.cv.name);
  return form;
}

// 202 {"status": "received"} for a stored application, a duplicate email and a honeypot hit alike.
export async function submitApplication(token: string, application: Application): Promise<void> {
  await publicPostForm<unknown>(`${applicationsPath(token)}/applications`, applicationForm(application));
}
