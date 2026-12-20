import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastStackProvider } from "@/components/ToastStack";
import { ApiError } from "@/lib/api/errors";
import { STATUS_REFRESH_INTERVAL_SECONDS } from "@/lib/constants";
import { formatTime } from "@/lib/dates";
import { candidateDetail, resetScreenWidth, setScreenWidth } from "@/test/candidates";
import type { CandidateDetail } from "../../types";
import { CandidateDetailsPage, type EvaluationAreaContext } from "./CandidateDetailsPage";

// The evaluation area belongs to another feature (Spec 5, tested with the panel); here a stand-in
// shows what the page hands it.
function EvaluationAreaStandIn({ candidate }: EvaluationAreaContext) {
  return <section aria-label="Evaluation area">{candidate.status}</section>;
}

// The Evaluations section belongs to the history feature (Spec 6, tested there); the stand-in
// shows whether the page says it is shown.
function EvaluationsStandIn(_candidate: CandidateDetail, isShown: boolean) {
  return (
    <section aria-label="Evaluations section" data-shown={String(isShown)}>
      Evaluations
    </section>
  );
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

const navigation = vi.hoisted(() => ({ search: "", router: { push: vi.fn(), replace: vi.fn() } }));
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

// The CV tab's address (S4-B30): the CV tests open the page on it.
const CV_TAB = "tab=cv";

function viewer() {
  return screen.getByRole("tabpanel", { name: "CV" });
}

function viewButton(name: "PDF" | "Extracted text"): HTMLButtonElement {
  return within(screen.getByRole("group", { name: "CV view" })).getByRole("button", { name }) as HTMLButtonElement;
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
    expect(screen.getByRole("heading", { level: 1, name: "Loading candidate" }).getAttribute("aria-busy")).toBe("true");
  });

  it("shows name, email, date in local time, status, and the consent record as stored (NFR-2, S3-AC20)", async () => {
    const candidate = candidateDetail();
    await renderDetails(candidate, "status=evaluated&page=2&tab=candidate");
    const localTime = formatTime(candidate.appliedAt);

    expect(screen.getByText("Senior Backend Engineer")).toBeTruthy();
    expect(screen.getByText(`Applied 20 Oct 2026 at ${localTime}`)).toBeTruthy();
    expect(screen.getAllByText("Evaluated").length).toBeGreaterThan(0);
    const card = within(screen.getByRole("tabpanel", { name: "Candidate" }));
    expect(card.getByText("mei.tanaka@example.com")).toBeTruthy();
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

  it("opens on the Evaluation tab with the evaluation area; the Evaluations tab shows the Evaluations section (D-63)", async () => {
    await renderDetails();
    expect(within(screen.getByRole("tabpanel", { name: "Evaluation" })).getByRole("region", { name: "Evaluation area" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Evaluations section" })).toBeNull();

    fireEvent.click(screen.getByRole("tab", { name: "Evaluations" }));
    expect(within(screen.getByRole("tabpanel", { name: "Evaluations" })).getByRole("region", { name: "Evaluations section" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Evaluation area" })).toBeNull();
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

  it("shows the load error as the page heading with Try again (design frame C8)", async () => {
    api.getCandidate.mockRejectedValueOnce(new ApiError("network")).mockResolvedValue(candidateDetail());
    render(
      <ToastStackProvider>
        <Details candidateId="cand-1" />
      </ToastStackProvider>,
    );
    expect(await screen.findByRole("heading", { level: 1, name: "Candidate couldn’t be loaded" })).toBeTruthy();
    expect(screen.queryByText("Candidate not found")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Mei Tanaka" })).toBeTruthy();
  });
});

describe("CV viewer (S4-B23 to S4-B26, D-53)", () => {
  it("shows the PDF in an iframe on a view link, with no sandbox and no referrer (S4-AC32)", async () => {
    await renderDetails(candidateDetail(), CV_TAB);

    await waitFor(() => expect(frame().getAttribute("src")).toBe(VIEW_URL));
    expect(api.createCvLink).toHaveBeenCalledWith("role-1", "cand-1", "view");
    // The server's expiry time of these links is in the past on this machine's clock (a clock
    // that is off): the viewer still asks only once, because it measures the age itself.
    expect(api.createCvLink).toHaveBeenCalledTimes(1);
    expect(frame().hasAttribute("sandbox")).toBe(false);
    expect(frame().getAttribute("referrerpolicy")).toBe("no-referrer");
    expect(viewButton("PDF").getAttribute("aria-pressed")).toBe("true");
    expect(within(viewer()).getByText("CV - Mei Tanaka.pdf")).toBeTruthy();
  });

  it("shows Loading PDF… with the toolbar disabled until the PDF has loaded", async () => {
    await renderDetails(candidateDetail(), CV_TAB);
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
    await renderDetails(candidateDetail({ cvText }), CV_TAB);

    const textButton = viewButton("Extracted text");
    fireEvent.click(textButton);
    expect(textButton.getAttribute("aria-pressed")).toBe("true");
    const region = screen.getByRole("region", { name: "Extracted CV text" });
    expect(region.textContent).toBe(cvText);
    expect(document.body.querySelector("script, b, img")).toBeNull();
    expect(region.getAttribute("tabindex")).toBe("0");
  });

  it("switches between PDF and Extracted text with the CV view buttons, both in the tab order (design)", async () => {
    await renderDetails(candidateDetail(), CV_TAB);
    expect(screen.queryByRole("tablist", { name: "CV views" })).toBeNull();
    expect([viewButton("PDF").tabIndex, viewButton("Extracted text").tabIndex]).toEqual([0, 0]);

    fireEvent.click(viewButton("Extracted text"));
    expect(viewButton("Extracted text").getAttribute("aria-pressed")).toBe("true");
    expect(viewButton("PDF").getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(viewButton("PDF"));
    expect(viewButton("PDF").getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByRole("region", { name: "Extracted CV text" })).toBeNull();
  });

  it("shows File unavailable and hides the viewer, Open in new tab, and both Downloads (S4-B26, S4-AC37, S4-E4)", async () => {
    api.createCvLink.mockRejectedValue(new ApiError("unexpected", [], "cv_unavailable"));
    await renderDetails(candidateDetail(), CV_TAB);

    expect(await screen.findByRole("heading", { name: "File unavailable" })).toBeTruthy();
    expect(screen.queryByTitle(/CV preview/)).toBeNull();
    expect(screen.queryByRole("button", { name: /Open in new tab/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Download/ })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "View extracted text" }));
    expect(viewButton("Extracted text").getAttribute("aria-pressed")).toBe("true");
    expect(document.activeElement).toBe(viewButton("Extracted text"));
  });

  it("shows a generic error with Try again when storage cannot be reached, not File unavailable (S4-E22, S4-AC38)", async () => {
    api.createCvLink.mockRejectedValueOnce(new ApiError("service_unavailable"));
    await renderDetails(candidateDetail(), CV_TAB);

    expect(await screen.findByText("The CV couldn’t be loaded right now.")).toBeTruthy();
    expect(screen.queryByText("File unavailable")).toBeNull();
    fireEvent.click(viewButton("Extracted text"));
    expect(screen.getByRole("region", { name: "Extracted CV text" })).toBeTruthy();
    fireEvent.click(viewButton("PDF"));

    fireEvent.click(within(viewer()).getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(frame()).toBeTruthy());
    expect(api.createCvLink).toHaveBeenCalledTimes(2);
  });

  it("opens on the Extracted text tab when the browser has no PDF viewer; Open and Download stay (S4-E21, S4-AC39)", async () => {
    browser.hasPdfViewer.mockReturnValue(false);
    await renderDetails(candidateDetail(), CV_TAB);

    expect(viewButton("Extracted text").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(viewButton("PDF"));
    expect(screen.getByRole("note").textContent).toBe("This browser can’t show the PDF here. Use Open in new tab or Download CV.");
    expect(screen.queryByTitle(/CV preview/)).toBeNull();
    expect(toolbarButton("Open in new tab").disabled).toBe(false);
    expect(toolbarButton("Download CV").disabled).toBe(false);
    expect(headerButton("Download CV")).toBeTruthy();
  });

  it("shows the mobile file card with Open PDF, then the extracted text, and no viewer (S4-B25, S4-AC36)", async () => {
    setScreenWidth(390);
    await renderDetails(candidateDetail(), CV_TAB);

    const card = within(screen.getByRole("region", { name: "CV - Mei Tanaka.pdf" }));
    expect(card.getByText("PDF")).toBeTruthy();
    expect(screen.queryByRole("group", { name: "CV view" })).toBeNull();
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
      await renderDetails(candidateDetail(), CV_TAB);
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
      await renderDetails(candidateDetail(), CV_TAB);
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
    await renderDetails(candidateDetail(), CV_TAB);

    expect(await screen.findByText("PDF · not available")).toBeTruthy();
    // A state of the page, said politely, not an alert (CR-2).
    expect(screen.getByRole("status").textContent).toContain("File unavailable.");
    expect(screen.queryAllByRole("alert")).toHaveLength(0);
    expect(screen.queryByRole("button", { name: "Open PDF" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Download CV" })).toBeNull();
  });
});

describe("Open in new tab and Download CV (S4-B5, S4-B23, S4-B24)", () => {
  async function renderLoadedViewer() {
    await renderDetails(candidateDetail(), CV_TAB);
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

  it("shows a generic error with Try again when a download link fails, and retries (S4-E22)", async () => {
    await renderLoadedViewer();
    api.createCvLink.mockRejectedValueOnce(new ApiError("service_unavailable"));

    fireEvent.click(toolbarButton("Download CV"));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("The CV couldn’t be downloaded.");
    expect(screen.queryByText("File unavailable")).toBeNull();

    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(browser.startDownload).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("closes the blank tab and shows the error when the open link fails", async () => {
    await renderLoadedViewer();
    api.createCvLink.mockRejectedValueOnce(new ApiError("network"));

    fireEvent.click(toolbarButton("Open in new tab"));
    expect((await screen.findByRole("alert")).textContent).toContain("The CV couldn’t be opened.Try again");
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

    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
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

function tab(name: string): HTMLElement {
  return screen.getByRole("tab", { name });
}

// Renders the page at an address; the read answers the sample candidate, or fails.
function renderAt(search: string, failure?: ApiError) {
  navigation.search = search;
  if (failure) api.getCandidate.mockRejectedValue(failure);
  else api.getCandidate.mockResolvedValue(candidateDetail());
  return render(
    <ToastStackProvider>
      <Details candidateId="cand-1" />
    </ToastStackProvider>,
  );
}

describe("Tabs of the details page (S4-B30, S4-AC45, D-63, NFR-21)", () => {
  it("shows four tabs named for screen readers, Evaluation selected, only the selected one in the tab order", async () => {
    await renderDetails();

    expect(screen.getByRole("tablist", { name: "Candidate sections" })).toBeTruthy();
    expect(screen.getAllByRole("tab").map((element) => element.textContent)).toEqual(["Evaluation", "CV", "Evaluations", "Candidate"]);
    expect(tab("Evaluation").getAttribute("aria-selected")).toBe("true");
    expect(screen.getAllByRole("tab").map((element) => element.tabIndex)).toEqual([0, -1, -1, -1]);
    expect(tab("Evaluation").getAttribute("aria-controls")).toBe(screen.getByRole("tabpanel", { name: "Evaluation" }).id);
  });

  it.each([
    ["tab=evaluations", "Evaluations"],
    ["tab=candidate", "Candidate"],
    ["tab=cv", "CV"],
    ["tab=xyz", "Evaluation"],
    ["", "Evaluation"],
    ["tab=", "Evaluation"],
  ])("opens the tab of ?%s on %s, without rewriting the address", async (search, name) => {
    await renderDetails(candidateDetail(), search);

    expect(tab(name).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tabpanel", { name })).toBeTruthy();
    expect(navigation.router.replace).not.toHaveBeenCalled();
  });

  it("writes the chosen tab with a replace, keeping the list's filters, and adds no history entry", async () => {
    await renderDetails(candidateDetail(), "status=evaluated&page=2");
    fireEvent.click(tab("Candidate"));

    expect(navigation.router.replace).toHaveBeenCalledWith("/roles/role-1/candidates/cand-1?status=evaluated&page=2&tab=candidate", {
      scroll: false,
    });
    expect(navigation.router.push).not.toHaveBeenCalled();
    expect(tab("Candidate").getAttribute("aria-selected")).toBe("true");
  });

  it("moves with the arrow keys, Home, and End, and writes each tab to the address", async () => {
    await renderDetails();
    tab("Evaluation").focus();

    fireEvent.keyDown(tab("Evaluation"), { key: "ArrowRight" });
    expect(document.activeElement).toBe(tab("CV"));
    expect(tab("CV").getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(tab("CV"), { key: "End" });
    expect(document.activeElement).toBe(tab("Candidate"));
    fireEvent.keyDown(tab("Candidate"), { key: "Home" });
    expect(document.activeElement).toBe(tab("Evaluation"));
    fireEvent.keyDown(tab("Evaluation"), { key: "ArrowLeft" });
    expect(tab("Candidate").getAttribute("aria-selected")).toBe("true");

    expect(navigation.router.replace.mock.calls.map((call) => new URL(call[0], "https://app.test").searchParams.get("tab"))).toEqual([
      "cv",
      "candidate",
      "evaluation",
      "candidate",
    ]);
  });

  it("follows the address when it changes, as Back and Forward do", async () => {
    const view = renderAt("tab=cv");
    await screen.findByRole("heading", { level: 1, name: "Mei Tanaka" });
    expect(tab("CV").getAttribute("aria-selected")).toBe("true");

    navigation.search = "tab=evaluations";
    view.rerender(
      <ToastStackProvider>
        <Details candidateId="cand-1" />
      </ToastStackProvider>,
    );
    expect(tab("Evaluations").getAttribute("aria-selected")).toBe("true");
  });

  it("keeps the CV tab mounted, hidden, after leaving it: the PDF is not loaded again (S4-B24)", async () => {
    await renderDetails(candidateDetail(), CV_TAB);
    await waitFor(() => frame());
    const shownFrame = frame();

    fireEvent.click(tab("Candidate"));
    expect(screen.queryByRole("tabpanel", { name: "CV" })).toBeNull();
    expect(shownFrame.isConnected).toBe(true);
    expect(shownFrame.closest("[role='tabpanel']")?.hasAttribute("hidden")).toBe(true);
    expect(shownFrame.closest("[role='tabpanel']")?.hasAttribute("inert")).toBe(true);

    fireEvent.click(tab("CV"));
    expect(frame()).toBe(shownFrame);
    expect(api.createCvLink).toHaveBeenCalledTimes(1);
  });

  it("keeps the Evaluations tab mounted, hidden and inert, after leaving it, and tells it when it is shown", async () => {
    await renderDetails(candidateDetail(), "tab=evaluations");
    const shownSection = screen.getByRole("region", { name: "Evaluations section" });
    expect(shownSection.getAttribute("data-shown")).toBe("true");

    fireEvent.click(tab("Evaluation"));
    expect(screen.queryByRole("tabpanel", { name: "Evaluations" })).toBeNull();
    expect(shownSection.isConnected).toBe(true);
    expect(shownSection.getAttribute("data-shown")).toBe("false");
    expect(shownSection.closest("[role='tabpanel']")?.hasAttribute("hidden")).toBe(true);
    expect(shownSection.closest("[role='tabpanel']")?.hasAttribute("inert")).toBe(true);

    fireEvent.click(tab("Evaluations"));
    expect(screen.getByRole("region", { name: "Evaluations section" })).toBe(shownSection);
    expect(shownSection.getAttribute("data-shown")).toBe("true");
  });
});

describe("One h1 in every state (UI-B10, UI-AC11)", () => {
  function h1Names(): string[] {
    return screen.getAllByRole("heading", { level: 1 }).map((heading) => heading.textContent ?? "");
  }

  it("has the hidden busy h1 only while loading", () => {
    api.getCandidate.mockReturnValue(new Promise(() => {}));
    render(
      <ToastStackProvider>
        <Details candidateId="cand-1" />
      </ToastStackProvider>,
    );
    expect(h1Names()).toEqual(["Loading candidate"]);
    expect(screen.getByRole("heading", { level: 1 }).className).toBe("visually-hidden");
  });

  it("has the error card's h1 only", async () => {
    renderAt("", new ApiError("network"));
    await screen.findByRole("heading", { level: 1, name: "Candidate couldn’t be loaded" });
    expect(h1Names()).toEqual(["Candidate couldn’t be loaded"]);
    expect(screen.getByRole("alert").textContent).toContain("Nothing has been lost.");
  });

  it("has the Not found card's h1 only", async () => {
    renderAt("", new ApiError("not_found"));
    await screen.findByRole("heading", { level: 1, name: "Candidate not found" });
    expect(h1Names()).toEqual(["Candidate not found"]);
  });

  it.each(["evaluation", "cv", "evaluations", "candidate"])("has the name as the only h1 on the %s tab", async (key) => {
    await renderDetails(candidateDetail(), `tab=${key}`);
    expect(h1Names()).toEqual(["Mei Tanaka"]);
  });

  it.each([
    ["processing", candidateDetail({ status: "processing", evaluation: null })],
    ["failed", candidateDetail({ status: "failed", evaluation: null })],
  ])("has the name as the only h1 while %s", async (_status, candidate) => {
    await renderDetails(candidate);
    expect(h1Names()).toEqual(["Mei Tanaka"]);
  });
});

describe("Header (design, D-73, UI-B6, S4-B34)", () => {
  it("keeps Back to candidates, to the list of the same role with its filters and without the tab (S4-AC50)", async () => {
    await renderDetails(candidateDetail(), "sort=score_asc&page=2&tab=cv");
    const back = screen.getByRole("link", { name: "Back to candidates" });

    expect(back.getAttribute("href")).toBe("/roles/role-1/candidates?sort=score_asc&page=2");
    expect(screen.queryByRole("navigation", { name: /breadcrumb/i })).toBeNull();
  });

  it("points Back to candidates at the plain list when the address has no filters", async () => {
    await renderDetails();
    expect(screen.getByRole("link", { name: "Back to candidates" }).getAttribute("href")).toBe("/roles/role-1/candidates");
  });

  it("puts the role title as the context line above the name", async () => {
    await renderDetails();
    const title = screen.getByRole("heading", { level: 1, name: "Mei Tanaka" });
    const context = screen.getByText("Senior Backend Engineer");
    expect(context.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("shows Delete as a round icon-only button with its accessible name and a pointer tooltip", async () => {
    await renderDetails();
    const button = headerButton("Delete candidate");

    expect(button.getAttribute("title")).toBe("Delete candidate");
    expect(button.querySelector(".visually-hidden")?.textContent).toBe("Delete candidate");
  });

  it("shows the initials of the first and last words in the tile, hidden from screen readers", async () => {
    await renderDetails(candidateDetail({ name: "Ana-María de la Cruz" }));
    expect(screen.getByText("AC").getAttribute("aria-hidden")).toBe("true");
  });

  it("shows a person icon in the tile when the name has no letter", async () => {
    await renderDetails(candidateDetail({ name: "— —" }));
    const title = screen.getByRole("heading", { level: 1, name: "— —" });
    const tile = title.closest("header")?.previousElementSibling;
    expect(tile?.querySelector("svg.lucide-user")).toBeTruthy();
  });

  it("shows the score chip on the other tabs only, not beside the ring of the Evaluation tab", async () => {
    await renderDetails();
    expect(screen.queryByText("86 · Strong match")).toBeNull();

    fireEvent.click(tab("Candidate"));
    expect(screen.getByText("86 · Strong match")).toBeTruthy();
  });

  it("shows a long name in full as the h1", async () => {
    const name = "Maximiliana Alexandrina Konstantinopoulou-Vanderbilt Rodríguez";
    await renderDetails(candidateDetail({ name }));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(name);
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
    expect(within(dialog).getByText("mei.tanaka@example.com · Senior Backend Engineer")).toBeTruthy();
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

  describe("deleting a candidate that is still being evaluated (CR-4, S4-AC12)", () => {
    const INTERVAL = STATUS_REFRESH_INTERVAL_SECONDS * 1000;

    async function renderProcessing() {
      render(
        <ToastStackProvider>
          <Details candidateId="cand-1" />
        </ToastStackProvider>,
      );
      await act(() => vi.advanceTimersByTimeAsync(0));
    }

    async function deleteFromDialog() {
      fireEvent.click(screen.getByRole("button", { name: "Delete candidate" }));
      const dialog = screen.getByRole("alertdialog", { name: "Delete this candidate?" });
      fireEvent.click(within(dialog).getByRole("button", { name: "Delete candidate" }));
      await act(() => vi.advanceTimersByTimeAsync(0));
      expect(navigation.router.push).toHaveBeenCalledWith("/roles/role-1/candidates");
    }

    beforeEach(() => {
      vi.useFakeTimers();
      api.deleteCandidate.mockResolvedValue(undefined);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("ignores a refresh read that was on its way when the delete succeeded", async () => {
      let answerRead: (error: unknown) => void = () => {};
      api.getCandidate
        .mockResolvedValueOnce(candidateDetail({ status: "processing", evaluation: null }))
        .mockReturnValueOnce(new Promise((_resolve, reject) => (answerRead = reject)));
      await renderProcessing();
      await act(() => vi.advanceTimersByTimeAsync(INTERVAL));
      expect(api.getCandidate).toHaveBeenCalledTimes(2);

      await deleteFromDialog();
      // The list has not opened yet (the router is a stand-in) when the read answers "not found".
      await act(async () => answerRead(new ApiError("not_found")));

      expect(screen.queryByRole("heading", { name: "Candidate not found" })).toBeNull();
    });

    it("starts no refresh read after the delete succeeded", async () => {
      api.getCandidate
        .mockResolvedValueOnce(candidateDetail({ status: "processing", evaluation: null }))
        .mockRejectedValue(new ApiError("not_found"));
      await renderProcessing();

      await deleteFromDialog();
      await act(() => vi.advanceTimersByTimeAsync(INTERVAL * 2));

      expect(api.getCandidate).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole("heading", { name: "Candidate not found" })).toBeNull();
    });
  });
});

describe("CV states already there are not alerts (CR-2)", () => {
  it("shows File unavailable with its heading and says its text politely, not as an alert", async () => {
    api.createCvLink.mockRejectedValue(new ApiError("unexpected", [], "cv_unavailable"));
    await renderDetails(candidateDetail(), CV_TAB);

    expect(await screen.findByRole("heading", { level: 2, name: "File unavailable" })).toBeTruthy();
    expect(within(viewer()).getByRole("status").textContent).toContain("The CV file can’t be shown or downloaded right now.");
    expect(screen.queryAllByRole("alert")).toHaveLength(0);
  });

  it("says The CV couldn’t be loaded politely, not as an alert", async () => {
    api.createCvLink.mockRejectedValueOnce(new ApiError("service_unavailable"));
    await renderDetails(candidateDetail(), CV_TAB);

    await waitFor(() =>
      expect(within(viewer()).getByRole("status").textContent).toBe("The CV couldn’t be loaded right now."),
    );
    expect(screen.queryAllByRole("alert")).toHaveLength(0);
  });
});
