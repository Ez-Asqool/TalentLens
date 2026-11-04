import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastStackProvider } from "@/components/ToastStack";
import { ApiError } from "@/lib/api/errors";
import { formatTime } from "@/lib/dates";
import { candidateDetail, resetScreenWidth, setScreenWidth } from "@/test/candidates";
import type { CandidateDetail } from "../../types";
import { CandidateDetailsPage, type EvaluationAreaContext } from "./CandidateDetailsPage";

// The evaluation area belongs to another feature (Spec 5, tested with the panel); here a stand-in
// shows what the page hands it.
function EvaluationAreaStandIn({ candidate }: EvaluationAreaContext) {
  return <section aria-label="Evaluation area">{candidate.status}</section>;
}

// The Evaluations section belongs to the history feature (Spec 6, tested there).
function EvaluationsStandIn() {
  return <section aria-label="Evaluations section">Evaluations</section>;
}

function Details({ candidateId }: { candidateId: string }) {
  return (
    <CandidateDetailsPage
      roleId="role-1"
      candidateId={candidateId}
      renderEvaluation={EvaluationAreaStandIn}
      renderEvaluations={EvaluationsStandIn}
    />
  );
}

const navigation = vi.hoisted(() => ({ search: "", router: { push: vi.fn() } }));
const api = vi.hoisted(() => ({ getCandidate: vi.fn(), createCvLink: vi.fn(), deleteCandidate: vi.fn() }));
const browser = vi.hoisted(() => ({
  openBlankTab: vi.fn(),
  showInTab: vi.fn(),
  startDownload: vi.fn(),
  hasPdfViewer: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => new URLSearchParams(navigation.search),
}));
vi.mock("../../api", () => api);
vi.mock("../../browserTabs", () => browser);

const VIEW_URL = "https://storage.test/sign/cvs/role-1/a.pdf?token=view-1";
const fakeTab = { close: vi.fn() };
let linkNumber = 0;

// The first link is the viewer's; every later one is numbered, so each request is told apart.
async function nextLink(_roleId: string, _candidateId: string, purpose: "view" | "download") {
  linkNumber += 1;
  const url = linkNumber === 1 ? VIEW_URL : `https://storage.test/sign/${purpose}-${linkNumber}`;
  return { url, expiresAt: "2026-10-21T10:05:00Z" };
}

beforeEach(() => {
  navigation.search = "";
  linkNumber = 0;
  browser.hasPdfViewer.mockReturnValue(true);
  browser.openBlankTab.mockReturnValue(fakeTab);
  api.createCvLink.mockImplementation(nextLink);
});

afterEach(() => {
  resetScreenWidth();
});

async function renderDetails(candidate: CandidateDetail = candidateDetail(), search = "") {
  navigation.search = search;
  api.getCandidate.mockResolvedValue(candidate);
  render(
    <ToastStackProvider>
      <Details candidateId={candidate.id} />
    </ToastStackProvider>,
  );
  await screen.findByRole("heading", { level: 1, name: candidate.name });
}

function viewer() {
  return screen.getByRole("region", { name: "CV" });
}

function frame(): HTMLIFrameElement {
  return screen.getByTitle("CV preview, CV - Mei Tanaka.pdf") as HTMLIFrameElement;
}

function headerButton(name: string): HTMLButtonElement {
  return within(screen.getByRole("group", { name: "Candidate actions" })).getByRole("button", { name }) as HTMLButtonElement;
}

function toolbarButton(name: string): HTMLButtonElement {
  return within(viewer()).getByRole("button", { name }) as HTMLButtonElement;
}

describe("CandidateDetailsPage: page and candidate card (S4-B4)", () => {
  it("shows the loading skeleton", () => {
    api.getCandidate.mockReturnValue(new Promise(() => {}));
    render(
      <ToastStackProvider>
        <Details candidateId="cand-1" />
      </ToastStackProvider>,
    );
    expect(screen.getByRole("status").textContent).toBe("Loading candidate");
  });

  it("shows name, email, date in local time, status, and the consent record as stored (NFR-2, S3-AC20)", async () => {
    const candidate = candidateDetail();
    await renderDetails(candidate, "status=evaluated&page=2");
    const localTime = formatTime(candidate.appliedAt);

    expect(screen.getByText("Senior Backend Engineer")).toBeTruthy();
    expect(screen.getByText(`Applied 20 Oct 2026 at ${localTime}`)).toBeTruthy();
    expect(screen.getAllByText("Evaluated").length).toBeGreaterThan(0);
    const card = within(screen.getByRole("complementary", { name: "Candidate" }));
    expect(card.getByText("mei.tanaka@mail.com")).toBeTruthy();
    expect(card.getAllByText(`20 Oct 2026, ${localTime}`)).toHaveLength(2);
    expect(card.getByText("Consent text version")).toBeTruthy();
    expect(card.getByText("2026-10-21")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to candidates" }).getAttribute("href")).toBe(
      "/roles/role-1/candidates?status=evaluated&page=2",
    );
  });

  it("offers no way to edit the name or email (S4-B12, S4-AC13)", async () => {
    await renderDetails();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button", { name: /Edit/ })).toBeNull();
  });

  it("shows the evaluation area first, then the CV, the card, and the Evaluations section (Spec 5 and 6 designs)", async () => {
    await renderDetails();
    const regions = screen.getAllByRole("region").map((region) => region.getAttribute("aria-label"));
    expect(regions.indexOf("Evaluation area")).toBeLessThan(regions.indexOf("CV"));
    expect(regions.indexOf("CV")).toBeLessThan(regions.indexOf("Evaluations section"));
    expect(screen.queryByText("All evaluations (defined in Spec 6)")).toBeNull();
    expect(screen.queryByText("Evaluation (defined in Spec 5)")).toBeNull();
  });

  it("shows Candidate not found for a missing or someone else's candidate (S4-AC8, S4-E2)", async () => {
    api.getCandidate.mockRejectedValue(new ApiError("not_found"));
    navigation.search = "sort=score_asc";
    render(
      <ToastStackProvider>
        <Details candidateId="other" />
      </ToastStackProvider>,
    );
    expect(await screen.findByRole("heading", { level: 1, name: "Candidate not found" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to candidates" }).getAttribute("href")).toBe(
      "/roles/role-1/candidates?sort=score_asc",
    );
    expect(api.createCvLink).not.toHaveBeenCalled();
  });

  it("shows the load error as the page heading with Retry (design frame C8)", async () => {
    api.getCandidate.mockRejectedValueOnce(new ApiError("network")).mockResolvedValue(candidateDetail());
    render(
      <ToastStackProvider>
        <Details candidateId="cand-1" />
      </ToastStackProvider>,
    );
    expect(await screen.findByRole("heading", { level: 1, name: "Candidate couldn’t be loaded" })).toBeTruthy();
    expect(screen.queryByText("Candidate not found")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Mei Tanaka" })).toBeTruthy();
  });
});

describe("CV viewer (S4-B23 to S4-B26, D-53)", () => {
  it("shows the PDF in an iframe on a view link, with no sandbox and no referrer (S4-AC32)", async () => {
    await renderDetails();

    await waitFor(() => expect(frame().getAttribute("src")).toBe(VIEW_URL));
    expect(api.createCvLink).toHaveBeenCalledWith("role-1", "cand-1", "view");
    // The server's expiry time of these links is in the past on this machine's clock (a clock
    // that is off): the viewer still asks only once, because it measures the age itself.
    expect(api.createCvLink).toHaveBeenCalledTimes(1);
    expect(frame().hasAttribute("sandbox")).toBe(false);
    expect(frame().getAttribute("referrerpolicy")).toBe("no-referrer");
    expect(within(viewer()).getByRole("tab", { name: "CV" }).getAttribute("aria-selected")).toBe("true");
    expect(within(viewer()).getByText("CV - Mei Tanaka.pdf")).toBeTruthy();
  });

  it("shows Loading PDF… with the toolbar disabled until the PDF has loaded", async () => {
    await renderDetails();
    await waitFor(() => frame());

    expect(screen.getByText("Loading PDF…")).toBeTruthy();
    expect(toolbarButton("Open in new tab").disabled).toBe(true);
    expect(toolbarButton("Download CV").disabled).toBe(true);

    fireEvent.load(frame());
    expect(screen.queryByText("Loading PDF…")).toBeNull();
    expect(toolbarButton("Open in new tab").disabled).toBe(false);
    expect(toolbarButton("Download CV").disabled).toBe(false);
  });

  it("shows the extracted text as plain text in its tab, with HTML shown literally (S4-AC5, S4-E10)", async () => {
    const cvText = 'SUMMARY\n<script>alert(1)</script>\n<b>Backend</b> <img src=x onerror="alert(2)">';
    await renderDetails(candidateDetail({ cvText }));

    const textTab = within(viewer()).getByRole("tab", { name: "Extracted text" });
    fireEvent.click(textTab);
    expect(textTab.getAttribute("aria-selected")).toBe("true");
    const region = screen.getByRole("region", { name: "Extracted CV text" });
    expect(region.textContent).toBe(cvText);
    expect(document.body.querySelector("script, b, img")).toBeNull();
    expect(region.getAttribute("tabindex")).toBe("0");
  });

  it("moves between the tabs with the arrow keys", async () => {
    await renderDetails();
    const cvTab = within(viewer()).getByRole("tab", { name: "CV" });
    cvTab.focus();

    fireEvent.keyDown(cvTab, { key: "ArrowRight" });
    const textTab = within(viewer()).getByRole("tab", { name: "Extracted text" });
    expect(textTab.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(textTab);
    fireEvent.keyDown(textTab, { key: "Home" });
    expect(cvTab.getAttribute("aria-selected")).toBe("true");
  });

  it("shows File unavailable and hides the viewer, Open in new tab, and both Downloads (S4-B26, S4-AC37, S4-E4)", async () => {
    api.createCvLink.mockRejectedValue(new ApiError("unexpected", [], "cv_unavailable"));
    await renderDetails();

    expect(await screen.findByRole("heading", { name: "File unavailable" })).toBeTruthy();
    expect(screen.queryByTitle(/CV preview/)).toBeNull();
    expect(screen.queryByRole("button", { name: /Open in new tab/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Download/ })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "View extracted text" }));
    const textTab = within(viewer()).getByRole("tab", { name: "Extracted text" });
    expect(textTab.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(textTab);
  });

  it("shows a generic error with Retry when storage cannot be reached, not File unavailable (S4-E22, S4-AC38)", async () => {
    api.createCvLink.mockRejectedValueOnce(new ApiError("service_unavailable"));
    await renderDetails();

    expect(await screen.findByText("The CV couldn’t be loaded right now.")).toBeTruthy();
    expect(screen.queryByText("File unavailable")).toBeNull();
    fireEvent.click(within(viewer()).getByRole("tab", { name: "Extracted text" }));
    expect(screen.getByRole("region", { name: "Extracted CV text" })).toBeTruthy();
    fireEvent.click(within(viewer()).getByRole("tab", { name: "CV" }));

    fireEvent.click(within(viewer()).getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(frame()).toBeTruthy());
    expect(api.createCvLink).toHaveBeenCalledTimes(2);
  });

  it("opens on the Extracted text tab when the browser has no PDF viewer; Open and Download stay (S4-E21, S4-AC39)", async () => {
    browser.hasPdfViewer.mockReturnValue(false);
    await renderDetails();

    expect(within(viewer()).getByRole("tab", { name: "Extracted text" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.click(within(viewer()).getByRole("tab", { name: "CV" }));
    expect(screen.getByRole("note").textContent).toBe("This browser can’t show the PDF here. Use Open in new tab or Download CV.");
    expect(screen.queryByTitle(/CV preview/)).toBeNull();
    expect(toolbarButton("Open in new tab").disabled).toBe(false);
    expect(toolbarButton("Download CV").disabled).toBe(false);
    expect(headerButton("Download CV")).toBeTruthy();
  });

  it("shows the mobile file card with Open PDF, then the extracted text, and no viewer (S4-B25, S4-AC36)", async () => {
    setScreenWidth(390);
    await renderDetails();

    const card = within(screen.getByRole("region", { name: "CV - Mei Tanaka.pdf" }));
    expect(card.getByText("PDF")).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.queryByTitle(/CV preview/)).toBeNull();
    expect(screen.getByRole("heading", { name: "Extracted text" })).toBeTruthy();

    fireEvent.click(card.getByRole("button", { name: "Open PDF" }));
    await waitFor(() => expect(browser.showInTab).toHaveBeenCalledWith(fakeTab, expect.stringContaining("view-")));
  });

  it("asks for a new link when the viewer is shown again after its link expired (S4-B24, S4-E20)", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-21T10:00:00Z"));
    setScreenWidth(1280);
    try {
      await renderDetails();
      await waitFor(() => expect(frame().getAttribute("src")).toBe(VIEW_URL));
      fireEvent.load(frame());

      // Past CV_LINK_EXPIRY_MINUTES (the first link expires at 10:05), the screen narrows to the
      // mobile layout and widens again, for example a rotated tablet: the viewer is shown again.
      vi.setSystemTime(new Date("2026-10-21T10:06:00Z"));
      act(() => setScreenWidth(390));
      expect(screen.queryByTitle(/CV preview/)).toBeNull();
      act(() => setScreenWidth(1280));

      await waitFor(() => expect(frame().getAttribute("src")).toBe("https://storage.test/sign/view-2"));
      expect(api.createCvLink.mock.calls.map((call) => call[2])).toEqual(["view", "view"]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps the link when the viewer is shown again before it expired", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-21T10:00:00Z"));
    setScreenWidth(1280);
    try {
      await renderDetails();
      await waitFor(() => expect(frame().getAttribute("src")).toBe(VIEW_URL));

      vi.setSystemTime(new Date("2026-10-21T10:02:00Z"));
      act(() => setScreenWidth(390));
      act(() => setScreenWidth(1280));

      expect(frame().getAttribute("src")).toBe(VIEW_URL);
      expect(api.createCvLink).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows File unavailable in the mobile file card", async () => {
    setScreenWidth(390);
    api.createCvLink.mockRejectedValue(new ApiError("unexpected", [], "cv_unavailable"));
    await renderDetails();

    expect(await screen.findByText("PDF · not available")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain("File unavailable.");
    expect(screen.queryByRole("button", { name: "Open PDF" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Download CV" })).toBeNull();
  });
});

describe("Open in new tab and Download CV (S4-B5, S4-B23, S4-B24)", () => {
  async function renderLoadedViewer() {
    await renderDetails();
    await waitFor(() => frame());
    fireEvent.load(frame());
  }

  it("opens a tab at once and points it at a new view link (owner decision D)", async () => {
    await renderLoadedViewer();
    fireEvent.click(toolbarButton("Open in new tab"));

    expect(browser.openBlankTab).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(browser.showInTab).toHaveBeenCalledWith(fakeTab, "https://storage.test/sign/view-2"));
    expect(await screen.findByText("Opened in a new tab")).toBeTruthy();
  });

  it("asks for a new link for every use, also after the earlier link expired (S4-AC34, S4-AC35, S4-E20)", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      await renderLoadedViewer();
      fireEvent.click(toolbarButton("Download CV"));
      await waitFor(() => expect(browser.startDownload).toHaveBeenCalledWith("https://storage.test/sign/download-2"));

      // Past CV_LINK_EXPIRY_MINUTES: the next actions still work, each with a new link.
      vi.setSystemTime(Date.now() + 6 * 60 * 1000);
      fireEvent.click(toolbarButton("Download CV"));
      await waitFor(() => expect(browser.startDownload).toHaveBeenLastCalledWith("https://storage.test/sign/download-3"));
      fireEvent.click(toolbarButton("Open in new tab"));
      await waitFor(() => expect(browser.showInTab).toHaveBeenLastCalledWith(fakeTab, "https://storage.test/sign/view-4"));

      expect(api.createCvLink.mock.calls.map((call) => call[2])).toEqual(["view", "download", "download", "view"]);
      expect(screen.queryByRole("alert")).toBeNull();
      expect(frame().getAttribute("src")).toBe(VIEW_URL);
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows Preparing… on Download CV while the link is made, with the toolbar Download disabled", async () => {
    await renderLoadedViewer();
    let finish: (value: unknown) => void = () => {};
    api.createCvLink.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));

    fireEvent.click(headerButton("Download CV"));
    expect(headerButton("Preparing CV download").textContent).toBe("Preparing…");
    expect(toolbarButton("Preparing download").disabled).toBe(true);

    await act(async () => finish({ url: "https://storage.test/sign/download-x", expiresAt: "x" }));
    expect(browser.startDownload).toHaveBeenCalledWith("https://storage.test/sign/download-x");
    expect(await screen.findByText("Download started")).toBeTruthy();
  });

  it("shows a generic error with Retry when a download link fails, and retries (S4-E22)", async () => {
    await renderLoadedViewer();
    api.createCvLink.mockRejectedValueOnce(new ApiError("service_unavailable"));

    fireEvent.click(toolbarButton("Download CV"));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("The CV couldn’t be downloaded.");
    expect(screen.queryByText("File unavailable")).toBeNull();

    fireEvent.click(within(alert).getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(browser.startDownload).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("closes the blank tab and shows the error when the open link fails", async () => {
    await renderLoadedViewer();
    api.createCvLink.mockRejectedValueOnce(new ApiError("network"));

    fireEvent.click(toolbarButton("Open in new tab"));
    expect((await screen.findByRole("alert")).textContent).toContain("The CV couldn’t be opened.Retry");
    expect(fakeTab.close).toHaveBeenCalled();
    expect(browser.showInTab).not.toHaveBeenCalled();
  });

  it("shows the error and asks for no link when the browser blocks the new tab", async () => {
    await renderLoadedViewer();
    browser.openBlankTab.mockReturnValueOnce(null);

    fireEvent.click(toolbarButton("Open in new tab"));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("The CV couldn’t be opened. Your browser may have blocked the new tab.");
    expect(api.createCvLink).toHaveBeenCalledTimes(1);

    fireEvent.click(within(alert).getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(browser.showInTab).toHaveBeenCalledWith(fakeTab, "https://storage.test/sign/view-2"));
  });

  it("switches to File unavailable when the file is found missing on an action", async () => {
    await renderLoadedViewer();
    api.createCvLink.mockRejectedValueOnce(new ApiError("unexpected", [], "cv_unavailable"));

    fireEvent.click(toolbarButton("Download CV"));
    expect(await screen.findByRole("heading", { name: "File unavailable" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Download/ })).toBeNull();
  });

  it("shows Candidate not found when the candidate was deleted in another tab (S4-E23)", async () => {
    await renderLoadedViewer();
    api.createCvLink.mockRejectedValueOnce(new ApiError("not_found"));

    fireEvent.click(toolbarButton("Open in new tab"));
    expect(await screen.findByRole("heading", { level: 1, name: "Candidate not found" })).toBeTruthy();
  });
});

describe("Delete candidate (S4-B8 to S4-B10, S4-E3, S4-E6, NFR-22)", () => {
  async function openDeleteDialog(search = "") {
    await renderDetails(candidateDetail(), search);
    fireEvent.click(screen.getByRole("button", { name: "Delete candidate" }));
    return screen.getByRole("alertdialog", { name: "Delete this candidate?" });
  }

  it("asks for confirmation; Cancel has focus and deletes nothing (S4-AC9)", async () => {
    const dialog = await openDeleteDialog();
    expect(within(dialog).getByText("Mei Tanaka")).toBeTruthy();
    expect(within(dialog).getByText("mei.tanaka@mail.com · Senior Backend Engineer")).toBeTruthy();
    expect(within(dialog).getByText(/permanently removes the candidate’s CV file and all evaluations/)).toBeTruthy();
    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Cancel" }));

    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(api.deleteCandidate).not.toHaveBeenCalled();
  });

  it("closes with Escape", async () => {
    const dialog = await openDeleteDialog();
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("deletes once however often Delete is pressed, then opens the list with a toast (S4-E3)", async () => {
    let finish: () => void = () => {};
    api.deleteCandidate.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    const dialog = await openDeleteDialog("fit=strong&page=2");
    const confirm = within(dialog).getByRole("button", { name: "Delete candidate" });

    fireEvent.click(confirm);
    fireEvent.click(confirm);
    expect(within(dialog).getByRole("button", { name: "Deleting…" })).toBeTruthy();
    expect((within(dialog).getByRole("button", { name: "Cancel" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.getByRole("alertdialog")).toBeTruthy();

    await act(async () => finish());
    expect(api.deleteCandidate).toHaveBeenCalledTimes(1);
    expect(api.deleteCandidate).toHaveBeenCalledWith("role-1", "cand-1");
    expect(navigation.router.push).toHaveBeenCalledWith("/roles/role-1/candidates?fit=strong&page=2");
    expect(await screen.findByText("Candidate deleted")).toBeTruthy();
    expect(screen.getByText("Mei Tanaka’s CV file and all evaluations were deleted.")).toBeTruthy();
  });

  it("treats Not found on delete as already deleted: no error (S4-E3)", async () => {
    api.deleteCandidate.mockRejectedValue(new ApiError("not_found"));
    const dialog = await openDeleteDialog();

    fireEvent.click(within(dialog).getByRole("button", { name: "Delete candidate" }));
    await waitFor(() => expect(navigation.router.push).toHaveBeenCalledWith("/roles/role-1/candidates"));
    expect(screen.queryByText(/couldn’t be deleted/)).toBeNull();
  });

  it("shows the error and keeps the candidate when the delete fails; it can be retried (S4-E6)", async () => {
    api.deleteCandidate.mockRejectedValueOnce(new ApiError("network")).mockResolvedValue(undefined);
    const dialog = await openDeleteDialog();

    fireEvent.click(within(dialog).getByRole("button", { name: "Delete candidate" }));
    expect((await within(dialog).findByRole("alert")).textContent).toBe(
      "The candidate couldn’t be deleted because the connection failed. Nothing was removed. Try again.",
    );
    expect(navigation.router.push).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole("button", { name: "Delete candidate" }));
    await waitFor(() => expect(navigation.router.push).toHaveBeenCalledTimes(1));
    expect(api.deleteCandidate).toHaveBeenCalledTimes(2);
  });
});
