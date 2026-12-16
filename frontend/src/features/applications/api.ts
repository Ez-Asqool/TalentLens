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
  // The value of the hidden honeypot input: empty for every person (S3-B2).
  honeypot: string;
};

// The honeypot field (S3-B2). People never see or fill it, so it is sent empty; a bot that fills
// the page's inputs sends its value and gets a success answer that stores nothing. The name must
// stay neutral, with no word that autofill recognizes (url, website, company, address, phone,
// name, email, comment): browser autofill or a password manager filled the old name "website"
// for real candidates in production (D-91). Same name as HONEYPOT_FIELD in the backend service.
export const HONEYPOT_FIELD = "tl_ref_7";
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
