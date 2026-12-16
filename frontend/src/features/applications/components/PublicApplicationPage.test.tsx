import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { metadata } from "@/app/(public)/apply/[token]/page";
import { ROLE_DESCRIPTION_MAX_LENGTH } from "@/lib/constants";
import { MAX_CV_SIZE_BYTES } from "../fileChecks";
import { PublicApplicationPage } from "./PublicApplicationPage";

const TOKEN = "token-1";
const ROLE = {
  title: "Senior Backend Engineer",
  description: "We build <b>x</b> and **x**.\nKept line.\n\nWhat you’ll do\n- Build services\n• Own a part",
};
const VALID_NAME = "José O'Brien-Smith";
const CLOSED_TITLE = "This role isn’t accepting applications";

const fetchMock = vi.fn<typeof fetch>();

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function errorResponse(status: number, code: string, fields?: { field: string; rule: string }[]): Response {
  return jsonResponse(status, { error: { code, message: "x", ...(fields ? { fields } : {}) } });
}

const RECEIVED = () => jsonResponse(202, { status: "received" });

function pdfFile(name = "Maya_CV.pdf", size = 248 * 1024, type = "application/pdf"): File {
  const file = new File(["%PDF-1.7"], name, { type });
  Object.defineProperty(file, "size", { value: size });
  return file;
}

function deferred<Value>() {
  let resolve!: (value: Value) => void;
  const promise = new Promise<Value>((onResolve) => {
    resolve = onResolve;
  });
  return { promise, resolve };
}

async function renderOpenRole() {
  fetchMock.mockResolvedValueOnce(jsonResponse(200, ROLE));
  const view = render(<PublicApplicationPage token={TOKEN} />);
  await screen.findByRole("heading", { level: 1, name: ROLE.title });
  return view;
}

// The name is written out, not imported, so a rename of HONEYPOT_FIELD fails here (D-91).
function honeypotInput(): HTMLInputElement {
  return document.querySelector('input[name="tl_ref_7"]') as HTMLInputElement;
}

function fileInput(): HTMLInputElement {
  return document.querySelector('input[type="file"]') as HTMLInputElement;
}

function chooseFiles(...files: File[]) {
  fireEvent.change(fileInput(), { target: { files } });
}

function liveRegionText(): string {
  return document.querySelector("section [aria-live='polite']")?.textContent ?? "";
}

// The error summary box, focused after a failed Submit. It is not an alert (S2-B23 pattern).
function errorSummary(): HTMLElement {
  const summary = document.querySelector<HTMLElement>("section > [tabindex='-1']");
  if (!summary) throw new Error("No error summary");
  return summary;
}

// The class lucide-react gives an icon, for example "lucide-circle-alert".
function iconNames(element: Element): string[] {
  return Array.from(element.querySelectorAll("svg")).map((icon) => {
    expect(icon.getAttribute("aria-hidden")).toBe("true");
    return (icon.getAttribute("class") ?? "").split(" ").find((name) => name.startsWith("lucide-")) ?? "";
  });
}

// The text linked to an element through aria-describedby.
function descriptionOf(element: HTMLElement): string {
  const ids = (element.getAttribute("aria-describedby") ?? "").split(" ").filter(Boolean);
  return ids.map((id) => document.getElementById(id)?.textContent ?? "").join(" ");
}

function fillValidForm() {
  fireEvent.change(screen.getByLabelText("Full name"), { target: { value: VALID_NAME } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "maya@example.com" } });
  chooseFiles(pdfFile());
  fireEvent.click(screen.getByRole("checkbox"));
}

function submitButton(): HTMLButtonElement {
  return screen.getByRole("button", { name: /^Submit/ }) as HTMLButtonElement;
}

function sentRequest(callIndex = 1): { url: string; init: RequestInit } {
  const [url, init] = fetchMock.mock.calls[callIndex];
  return { url: String(url), init: init ?? {} };
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    callback(0);
    return 0;
  });
});

describe("Page and role", () => {
  it("has the tab title Apply in every state and is not indexed", () => {
    expect(metadata.title).toBe("Apply");
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it("shows the loading skeleton, then the role, straight from the backend with no session", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, ROLE));
    render(<PublicApplicationPage token="tok/en ü" />);

    expect(screen.getByRole("status").textContent).toBe("Loading");
    await screen.findByRole("heading", { level: 1, name: ROLE.title });

    const { url, init } = sentRequest(0);
    // The FastAPI address, never a Next.js route (architecture.md section 6).
    expect(url).toBe("http://api.test/public/roles/tok%2Fen%20%C3%BC");
    expect(init.credentials).toBe("omit");
    expect(init.headers).toBeUndefined();
    expect(screen.getByRole("banner").querySelector("a")).toBeNull();
  });

  it("shows the description as plain text with paragraphs, kept line breaks and bullets (S3-AC27)", async () => {
    await renderOpenRole();

    expect(screen.getByText("About this role")).toBeTruthy();
    const firstParagraph = screen.getByText(/We build/);
    expect(firstParagraph.textContent).toBe("We build <b>x</b> and **x**.\nKept line.");
    expect(firstParagraph.querySelector("b, strong")).toBeNull();
    const items = screen.getAllByRole("listitem").map((item) => item.textContent);
    expect(items).toEqual(["Build services", "Own a part"]);
    expect(screen.getAllByRole("list")).toHaveLength(1);
    // Criteria are never part of the answer or the page (S3-AC18).
    expect(screen.queryByText(/criteria/i)).toBeNull();
  });

  it("shows a description of the maximum length in full (S3-AC28)", async () => {
    const description = "x".repeat(ROLE_DESCRIPTION_MAX_LENGTH);
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { ...ROLE, description }));
    render(<PublicApplicationPage token={TOKEN} />);

    await screen.findByRole("heading", { level: 1, name: ROLE.title });

    expect(screen.getByText(description).textContent).toHaveLength(ROLE_DESCRIPTION_MAX_LENGTH);
  });

  it("shows the closed page with no role title when the link is closed (S3-AC11)", async () => {
    fetchMock.mockResolvedValueOnce(errorResponse(404, "role_closed"));
    render(<PublicApplicationPage token={TOKEN} />);

    const heading = await screen.findByRole("heading", { level: 1, name: CLOSED_TITLE });
    expect(document.activeElement).toBe(heading);
    expect(
      screen.getByText(
        "Applications can’t be submitted with this link. If someone invited you to apply, contact them directly.",
      ),
    ).toBeTruthy();
    expect(screen.queryByRole("form")).toBeNull();
  });

  it("shows the role information error with Try again and the form locked, and loads again (S3-B13, S3-AC29)", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    render(<PublicApplicationPage token={TOKEN} />);

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByRole("heading", { level: 1, name: "Role information couldn’t be loaded" })).toBeTruthy();
    expect(alert.textContent).toContain("The connection was interrupted before the role arrived. Nothing has been lost.");
    expect(screen.queryByText(ROLE.title)).toBeNull();
    expect(screen.queryByRole("link", { name: "Apply now" })).toBeNull();

    // The form keeps its shape, but nothing can be changed or sent.
    expect(screen.getByText("You can apply once the role information has loaded.")).toBeTruthy();
    expect(screen.queryByText("All fields are required.")).toBeNull();
    expect((screen.getByLabelText("Full name") as HTMLInputElement).readOnly).toBe(true);
    expect((screen.getByLabelText("Email") as HTMLInputElement).readOnly).toBe(true);
    const submit = screen.getByRole("button", { name: "Submit application" }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    expect(submit.className).toMatch(/locked/);
    fireEvent.submit(submit.closest("form") as HTMLFormElement);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock.mockResolvedValueOnce(jsonResponse(200, ROLE));
    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));

    await screen.findByRole("heading", { level: 1, name: ROLE.title });
    expect(screen.getByText("All fields are required.")).toBeTruthy();
    expect((screen.getByLabelText("Full name") as HTMLInputElement).readOnly).toBe(false);
    expect((screen.getByRole("button", { name: "Submit application" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("moves focus to the form heading with Apply now (S3-B12)", async () => {
    await renderOpenRole();

    fireEvent.click(screen.getByRole("link", { name: "Apply now" }));

    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Apply for this role" }));
  });
});

describe("Form rules", () => {
  it("shows every field error after Submit, focuses the summary, and updates as the candidate types", async () => {
    await renderOpenRole();

    fireEvent.click(submitButton());

    const summary = errorSummary();
    expect(summary.textContent).toBe("4 fields need changes before you can submit.");
    expect(document.activeElement).toBe(summary);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const name = screen.getByLabelText("Full name");
    expect(name.getAttribute("aria-invalid")).toBe("true");
    expect(descriptionOf(name)).toBe("Enter your full name.");
    expect(descriptionOf(screen.getByLabelText("Email"))).toBe("Enter your email address.");
    const checkbox = screen.getByRole("checkbox");
    expect(checkbox.getAttribute("aria-invalid")).toBe("true");
    expect(descriptionOf(checkbox)).toBe("Please check the box to agree before you submit.");
    const [chooseButton] = screen.getAllByRole("button", { name: "Choose PDF" });
    expect(descriptionOf(chooseButton)).toContain("Choose your CV as a PDF.");

    fireEvent.change(name, { target: { value: "جين" } });
    expect(descriptionOf(name)).toBe("Please enter your name using English letters.");
    fireEvent.change(name, { target: { value: VALID_NAME } });
    expect(name.getAttribute("aria-invalid")).toBeNull();
    expect(descriptionOf(name)).toBe("2 to 100 characters, English letters.");
    expect(errorSummary().textContent).toBe("3 fields need changes before you can submit.");
  });

  it("the error summary is not an alert: it takes focus and is said once in the polite live region", async () => {
    await renderOpenRole();

    fireEvent.click(submitButton());

    expect(screen.queryAllByRole("alert")).toHaveLength(0);
    expect(errorSummary().getAttribute("role")).toBeNull();
    expect(document.activeElement).toBe(errorSummary());
    expect(liveRegionText()).toBe("4 fields need changes before you can submit.");
    expect(iconNames(errorSummary())).toEqual(["lucide-circle-alert"]);
    // A field error has its icon and its text, never colour alone (NFR-24).
    const nameMessage = document.getElementById(
      screen.getByLabelText("Full name").getAttribute("aria-describedby") ?? "",
    ) as HTMLElement;
    expect(iconNames(nameMessage)).toEqual(["lucide-circle-alert"]);
    expect(nameMessage.textContent).toBe("Enter your full name.");
  });

  it("checks the email shape and shows no errors before the first Submit", async () => {
    await renderOpenRole();
    const email = screen.getByLabelText("Email");

    fireEvent.change(email, { target: { value: "maya@example" } });
    expect(email.getAttribute("aria-invalid")).toBeNull();

    fireEvent.click(submitButton());
    expect(descriptionOf(email)).toBe("Enter a valid email address, like name@example.com.");
  });

  it("toggles consent with the whole row and with the checkbox", async () => {
    await renderOpenRole();
    const checkbox = screen.getByRole("checkbox");

    fireEvent.click(screen.getByText(/I agree that my application/));
    expect(checkbox.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(checkbox);
    expect(checkbox.getAttribute("aria-checked")).toBe("false");
    // The consent text states the two points of the Notes (S3-AC26).
    expect(descriptionOf(checkbox)).toBe("");
    expect(screen.getByText(/processed by an AI system/).textContent).toBe(
      "I agree that my application, including my CV, is processed by an AI system to help the " +
        "recruiter review it. The recruiter makes the final decision.",
    );
  });

  it("does not state how long the data is kept in the consent text (D-52)", async () => {
    await renderOpenRole();

    expect(screen.getByText(/processed by an AI system/).textContent).not.toContain("kept until");
  });

  it("has a honeypot checkbox, unticked, that people and screen readers never reach (D-92)", async () => {
    await renderOpenRole();

    const honeypot = honeypotInput();
    expect(honeypot.type).toBe("checkbox");
    expect(honeypot.value).toBe("1");
    expect(honeypot.checked).toBe(false);
    expect(honeypot.tabIndex).toBe(-1);
    expect(honeypot.getAttribute("aria-hidden")).toBe("true");
    expect(honeypot.getAttribute("autocomplete")).toBe("off");
    expect(honeypot.labels?.length ?? 0).toBe(0);
    // The only checkbox in the accessibility tree is the consent box.
    expect(screen.getAllByRole("checkbox")).toHaveLength(1);
    expect(screen.getByRole("checkbox")).not.toBe(honeypot);
  });

  it("gives the honeypot a neutral name and the password managers' opt-outs (D-91)", async () => {
    await renderOpenRole();

    const honeypot = honeypotInput();
    expect(honeypot.name).toBe("tl_ref_7");
    expect(document.querySelectorAll('input[name="tl_ref_7"]')).toHaveLength(1);
    expect(document.querySelector('input[name="website"]')).toBeNull();
    expect(honeypot.hasAttribute("data-1p-ignore")).toBe(true);
    expect(honeypot.getAttribute("data-lpignore")).toBe("true");
    expect(honeypot.hasAttribute("data-bwignore")).toBe(true);
    expect(honeypot.getAttribute("data-form-type")).toBe("other");
    // Still a trap for bots: in the form with the real fields, and not removed from the page.
    expect(honeypot.form).toBe(screen.getByLabelText("Full name").closest("form"));
    expect(honeypot.hidden).toBe(false);
    expect(honeypot.style.display).not.toBe("none");
  });
});

describe("CV choose-time checks", () => {
  it.each([
    [
      "more than one file",
      [pdfFile("a.pdf"), pdfFile("b.pdf")],
      "Only one file is allowed. Please upload a single PDF.",
    ],
    [
      "a file that is not a PDF",
      [pdfFile("Maya_CV.docx", 1000, "application/msword")],
      "“Maya_CV.docx” isn’t a PDF. Please choose your CV as a PDF file.",
    ],
    [
      "a file over the size limit",
      [pdfFile("big.pdf", MAX_CV_SIZE_BYTES + 1)],
      "“big.pdf” is larger than 5 MB. Please choose a PDF of 5 MB or less.",
    ],
  ])("refuses %s at once, clears the file and announces the message", async (_, files, message) => {
    await renderOpenRole();

    chooseFiles(...files);

    const [chooseButton] = screen.getAllByRole("button", { name: "Choose PDF" });
    expect(descriptionOf(chooseButton)).toBe(`PDF only, up to 5 MB and 10 pages. ${message}`);
    expect(screen.queryByRole("button", { name: /^Remove/ })).toBeNull();
    expect(liveRegionText()).toBe(message);
  });

  it("shows the chosen file and removes it, announcing both and returning focus to Choose PDF", async () => {
    await renderOpenRole();

    chooseFiles(pdfFile());
    expect(screen.getByText("Maya_CV.pdf")).toBeTruthy();
    expect(screen.getByText("248 KB")).toBeTruthy();
    expect(liveRegionText()).toBe("Maya_CV.pdf chosen.");

    fireEvent.click(screen.getByRole("button", { name: "Remove Maya_CV.pdf" }));

    expect(liveRegionText()).toBe("Maya_CV.pdf removed.");
    expect(document.activeElement?.textContent).toBe("Choose PDF");
  });

  it("draws the file row as the design: file icon, name, size, and Remove named with the file", async () => {
    await renderOpenRole();

    chooseFiles(pdfFile());

    const remove = screen.getByRole("button", { name: "Remove Maya_CV.pdf" });
    expect(remove.textContent).toBe("Remove");
    expect(iconNames(remove)).toEqual(["lucide-x"]);
    const row = remove.parentElement as HTMLElement;
    expect(iconNames(row)).toEqual(["lucide-file-text", "lucide-x"]);
    expect(row.textContent).toBe("Maya_CV.pdf248 KBRemove");
    expect(screen.queryByText("Drag your CV here, or")).toBeNull();
  });

  it("shows the drop area with its icon, its text, and Choose PDF before a file is chosen", async () => {
    await renderOpenRole();

    const dropText = screen.getByText("Drag your CV here, or");
    const dropArea = dropText.parentElement as HTMLElement;
    expect(iconNames(dropArea)).toEqual(["lucide-file-up"]);
    expect(within(dropArea).getByRole("button", { name: "Choose PDF" })).toBeTruthy();

    fireEvent.dragOver(dropArea, { dataTransfer: { files: [] } });
    expect(dropArea.textContent).toContain("Release to add your CV");
    fireEvent.drop(dropArea, { dataTransfer: { files: [pdfFile()] } });
    expect(screen.getByRole("button", { name: "Remove Maya_CV.pdf" })).toBeTruthy();
  });
});

describe("Submitting", () => {
  it("sends the text fields before the file, with an unticked honeypot as \"\", and shows success (S3-AC2)", async () => {
    await renderOpenRole();
    fillValidForm();
    const answer = deferred<Response>();
    fetchMock.mockReturnValueOnce(answer.promise);

    fireEvent.click(submitButton());

    expect(submitButton().disabled).toBe(true);
    expect(submitButton().textContent).toContain("Submitting");
    expect((screen.getByLabelText("Full name") as HTMLInputElement).readOnly).toBe(true);
    const { url, init } = sentRequest();
    expect(url).toBe("http://api.test/public/roles/token-1/applications");
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("omit");
    expect(init.headers).toBeUndefined();
    const body = init.body as FormData;
    expect(Array.from(body.keys())).toEqual(["name", "email", "consent", "tl_ref_7", "cv"]);
    expect(body.get("name")).toBe(VALID_NAME);
    expect(body.get("consent")).toBe("true");
    expect(body.get("tl_ref_7")).toBe("");
    expect((body.get("cv") as File).name).toBe("Maya_CV.pdf");

    await act(async () => answer.resolve(RECEIVED()));

    const heading = await screen.findByRole("heading", { name: "Application received" });
    expect(document.activeElement).toBe(heading);
    expect(screen.getByRole("status").textContent).toContain(
      "Thank you for applying for Senior Backend Engineer. You can close this page.",
    );
    // No score or evaluation, and the form is gone.
    expect(screen.queryByLabelText("Full name")).toBeNull();
  });

  it("sends a ticked honeypot as \"1\", so the server can catch the bot (S3-B2, D-92)", async () => {
    await renderOpenRole();
    fillValidForm();
    fireEvent.click(honeypotInput());
    expect(honeypotInput().checked).toBe(true);
    fetchMock.mockResolvedValueOnce(RECEIVED());

    fireEvent.click(submitButton());

    const body = sentRequest().init.body as FormData;
    expect(Array.from(body.keys())).toEqual(["name", "email", "consent", "tl_ref_7", "cv"]);
    expect(body.get("tl_ref_7")).toBe("1");
    await screen.findByRole("heading", { name: "Application received" });
  });

  it("shows the closed page when the role closed while filling the form (S3-E2)", async () => {
    await renderOpenRole();
    fillValidForm();
    fetchMock.mockResolvedValueOnce(errorResponse(404, "role_closed"));

    fireEvent.click(submitButton());

    expect(await screen.findByRole("heading", { level: 1, name: CLOSED_TITLE })).toBeTruthy();
    expect(screen.queryByText(ROLE.title)).toBeNull();
    expect(screen.queryByLabelText("Full name")).toBeNull();
  });

  it.each([
    ["cv_not_english", 422, "Only English CVs are accepted. Please upload your CV in English."],
    ["cv_too_many_pages", 422, "Your CV has more than 10 pages. Please upload a PDF of 10 pages or fewer."],
    [
      "cv_protected_or_damaged",
      422,
      "This PDF couldn’t be opened. It may be password-protected or damaged. Please upload a PDF without a password.",
    ],
    [
      "cv_too_little_text",
      422,
      "This PDF doesn’t have enough readable text. It may be a scan or a photo. Please upload a text-based PDF, for example one saved from a word processor.",
    ],
    ["cv_unreadable", 422, "Your CV could not be read. Please submit again, or upload a simpler version of the PDF."],
    ["cv_too_large", 413, "“Maya_CV.pdf” is larger than 5 MB. Please choose a PDF of 5 MB or less."],
  ])("keeps the refused file and shows the %s message", async (code, status, message) => {
    await renderOpenRole();
    fillValidForm();
    fetchMock.mockResolvedValueOnce(errorResponse(status, code));

    fireEvent.click(submitButton());

    const summary = await waitFor(errorSummary);
    expect(summary.textContent).toBe("1 field needs changes before you can submit.");
    await waitFor(() => expect(document.activeElement).toBe(summary));
    expect(screen.getByText(message)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remove Maya_CV.pdf" })).toBeTruthy();
  });

  it("places a server field rule next to its field until the field changes", async () => {
    await renderOpenRole();
    fillValidForm();
    fetchMock.mockResolvedValueOnce(
      errorResponse(422, "validation_failed", [{ field: "name", rule: "english_only" }]),
    );

    fireEvent.click(submitButton());

    const name = screen.getByLabelText("Full name");
    await waitFor(() =>
      expect(descriptionOf(name)).toBe("Please enter your name using English letters."),
    );
    fireEvent.change(name, { target: { value: "Maya Lindqvist" } });
    expect(name.getAttribute("aria-invalid")).toBeNull();
  });

  it("shows the brass rate-limit notice and keeps everything entered", async () => {
    await renderOpenRole();
    fillValidForm();
    fetchMock.mockResolvedValueOnce(errorResponse(429, "rate_limited"));

    fireEvent.click(submitButton());

    const notice = await screen.findByRole("alert");
    expect(notice.textContent).toBe("Too many attempts. Try again later.");
    expect((screen.getByLabelText("Full name") as HTMLInputElement).value).toBe(VALID_NAME);
    expect(submitButton().disabled).toBe(false);
  });

  it.each([
    ["a network failure", () => Promise.reject(new TypeError("Failed to fetch"))],
    ["a 500 answer", () => Promise.resolve(errorResponse(500, "internal_error"))],
    ["a 503 answer", () => Promise.resolve(errorResponse(503, "service_unavailable"))],
  ])("shows the unexpected error after %s, and Try again sends the same data", async (_, answer) => {
    await renderOpenRole();
    fillValidForm();
    fetchMock.mockImplementationOnce(answer);

    fireEvent.click(submitButton());

    const notice = await screen.findByRole("alert");
    expect(notice.textContent).toContain("Something went wrong");
    expect(notice.textContent).toContain("Everything you entered is still here.");
    fetchMock.mockResolvedValueOnce(RECEIVED());
    fireEvent.click(within(notice).getByRole("button", { name: "Try again" }));

    await screen.findByRole("heading", { name: "Application received" });
    const first = sentRequest(1).init.body as FormData;
    const second = sentRequest(2).init.body as FormData;
    expect(Array.from(second.entries())).toEqual(Array.from(first.entries()));
  });

  it("gives each notice its icon: a clock for the rate limit, an alert and Try again icon otherwise", async () => {
    await renderOpenRole();
    fillValidForm();
    fetchMock.mockResolvedValueOnce(errorResponse(429, "rate_limited"));
    fireEvent.click(submitButton());

    expect(iconNames(await screen.findByRole("alert"))).toEqual(["lucide-clock"]);

    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    fireEvent.click(submitButton());

    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Something went wrong"));
    const notice = screen.getByRole("alert");
    expect(iconNames(notice)).toEqual(["lucide-circle-alert", "lucide-refresh-cw"]);
    expect(within(notice).getByRole("button", { name: "Try again" }).getAttribute("type")).toBe("button");
  });

  it("keeps Submit disabled while busy, with a spinner and its label, as the shared Button", async () => {
    await renderOpenRole();
    fillValidForm();
    fetchMock.mockReturnValueOnce(deferred<Response>().promise);

    fireEvent.click(submitButton());

    const button = screen.getByRole("button", { name: "Submitting application" }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.getAttribute("type")).toBe("submit");
    expect(iconNames(button)).toEqual(["lucide-loader-circle"]);
    expect(button.querySelector("svg")?.getAttribute("class")).toContain("tl-spin");
  });
});

// The page frame of every state (Day 18 step 12a): the static lockup, exactly one h1 (UI-B10),
// and no link into the recruiter area.
const CLOSED_TEXT =
  "Applications can’t be submitted with this link. If someone invited you to apply, contact them directly.";

function expectOneH1(name: string): HTMLElement {
  const headings = screen.getAllByRole("heading", { level: 1 });
  expect(headings.map((heading) => heading.textContent)).toEqual([name]);
  return headings[0];
}

// The lockup is static (D-72, D-77): not a link, nothing focusable, no sweep; the wordmark is read
// out and only the lens is hidden.
function expectStaticLockup() {
  const banner = screen.getByRole("banner");
  expect(banner.textContent).toBe("TalentLens");
  expect(banner.querySelector("a, button, input, [tabindex]")).toBeNull();
  const lens = banner.querySelector("svg") as SVGElement;
  expect(lens.closest('[aria-hidden="true"]')).not.toBeNull();
  expect(lens.getAttribute("class") ?? "").not.toContain("tl-lens-sweep");
  const hiddenParts = Array.from(banner.querySelectorAll('[aria-hidden="true"]'));
  expect(hiddenParts.map((part) => part.textContent).join("")).toBe("");
}

// The only link the page may have is the in-page "Apply now".
function expectNoPageLinks() {
  const targets = Array.from(document.querySelectorAll("a")).map((link) => link.getAttribute("href") ?? "");
  expect(targets.every((target) => target.startsWith("#"))).toBe(true);
}

describe("Page frame and states", () => {
  it("loading: the static lockup and the hidden busy h1", () => {
    fetchMock.mockReturnValueOnce(deferred<Response>().promise);
    render(<PublicApplicationPage token={TOKEN} />);

    const heading = expectOneH1("Loading the application form");
    expect(heading.getAttribute("aria-busy")).toBe("true");
    expect(heading.className).toContain("visually-hidden");
    expectStaticLockup();
    expectNoPageLinks();
  });

  it("form: the role title is the one h1, and Apply now is the only link", async () => {
    await renderOpenRole();

    expectOneH1(ROLE.title);
    expectStaticLockup();
    expectNoPageLinks();
    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(["Apply now"]);
  });

  // The backend answers every closed case alike (S3-B3, S3-E1, S3-AC11), so the page shows one
  // card for all of them: paused, full, deleted, regenerated, and an unknown token.
  it.each([
    ["a paused, full, deleted or regenerated link", "role_closed"],
    ["an unknown or malformed token", "not_found"],
  ])("closed: the same card for %s", async (_, code) => {
    fetchMock.mockResolvedValueOnce(errorResponse(404, code));
    render(<PublicApplicationPage token={TOKEN} />);

    await screen.findByRole("heading", { level: 1, name: CLOSED_TITLE });
    const heading = expectOneH1(CLOSED_TITLE);
    expect(document.activeElement).toBe(heading);
    expect(heading.nextElementSibling?.textContent).toBe(CLOSED_TEXT);
    expect(heading.parentElement?.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    expect(screen.queryByText(ROLE.title)).toBeNull();
    expectStaticLockup();
    expectNoPageLinks();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  // The cause of the flaky "closed" test (Day 21): focus was moved in a passive effect, which
  // React runs in a later task, so a test that read the focus as soon as the heading appeared
  // could run first. Read the focus in the same turn as the heading's insertion: the commit must
  // already have moved it.
  it.each([
    ["closed", CLOSED_TITLE, () => fetchMock.mockResolvedValueOnce(errorResponse(404, "role_closed"))],
    ["success", "Application received", () => fetchMock.mockResolvedValueOnce(RECEIVED())],
  ])("%s: focus is on the h1 as soon as it is in the page", async (kind, title, answer) => {
    const focusedOnInsert: (Element | null)[] = [];
    const observer = new MutationObserver(() => {
      const heading = screen.queryByRole("heading", { level: 1, name: title });
      if (heading) focusedOnInsert.push(document.activeElement === heading ? heading : document.activeElement);
    });
    observer.observe(document.body, { childList: true, subtree: true });
    if (kind === "closed") {
      answer();
      render(<PublicApplicationPage token={TOKEN} />);
    } else {
      await renderOpenRole();
      fillValidForm();
      answer();
      fireEvent.click(submitButton());
    }

    const heading = await screen.findByRole("heading", { level: 1, name: title });
    observer.disconnect();
    expect(focusedOnInsert[0]).toBe(heading);
  });

  it("closed while filling the form: one h1 and no links", async () => {
    await renderOpenRole();
    fillValidForm();
    fetchMock.mockResolvedValueOnce(errorResponse(404, "role_closed"));

    fireEvent.click(submitButton());

    await screen.findByRole("heading", { level: 1, name: CLOSED_TITLE });
    expectOneH1(CLOSED_TITLE);
    expectStaticLockup();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });

  it("success: one h1 with the success copy, focus on it, and no links", async () => {
    await renderOpenRole();
    fillValidForm();
    fetchMock.mockResolvedValueOnce(RECEIVED());

    fireEvent.click(submitButton());

    await screen.findByRole("heading", { level: 1, name: "Application received" });
    const heading = expectOneH1("Application received");
    expect(document.activeElement).toBe(heading);
    expect(heading.nextElementSibling?.textContent).toBe(
      "Thank you for applying for Senior Backend Engineer. You can close this page.",
    );
    expectStaticLockup();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  it("role information error: one h1, the copy, Try again as a button, and no links", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    render(<PublicApplicationPage token={TOKEN} />);

    const alert = await screen.findByRole("alert");
    expectOneH1("Role information couldn’t be loaded");
    expect(within(alert).getByText("The connection was interrupted before the role arrived. Nothing has been lost.")).toBeTruthy();
    expect(within(alert).getByRole("button", { name: "Try again" }).tagName).toBe("BUTTON");
    expectStaticLockup();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });
});
