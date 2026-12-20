import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fitStyles from "@/components/FitLabel.module.css";
import ringStyles from "@/components/ScoreRing.module.css";
import { ApiError, SessionExpiredError } from "@/lib/api/errors";
import { COMPARE_STRENGTHS_VISIBLE, GAP_SUBJECT_MAX_LENGTH, MAX_COMPARE_CANDIDATES, MIN_COMPARE_CANDIDATES } from "@/lib/constants";
import { formatDateTime } from "@/lib/dates";
import { resetScreenWidth, setScreenWidth } from "@/test/candidates";
import { comparison, comparisonColumn, selectedCandidates } from "@/test/compare";
import type { ComparisonColumn, SelectedCandidate } from "../types";
import { ComparisonDialog } from "./ComparisonDialog";
import styles from "./Comparison.module.css";

const api = vi.hoisted(() => ({ getComparison: vi.fn() }));
vi.mock("../api", () => api);

const SUBTITLE = "Senior Backend Engineer · Criteria version 2 · Highest score first";
const MINIMUM_YEARS = 5;

beforeEach(() => {
  api.getComparison.mockReset();
});

afterEach(() => {
  resetScreenWidth();
});

function evaluationHref(candidateId: string, evaluationId: string): string {
  return `/roles/role-1/candidates/${candidateId}/evaluations/${evaluationId}`;
}

function dialogElement(candidates: SelectedCandidate[], minimumYears: number | null, onClose = vi.fn(), onVersionMissing = vi.fn()) {
  return (
    <ComparisonDialog
      roleId="role-1"
      roleTitle="Senior Backend Engineer"
      versionNumber={2}
      minimumYears={minimumYears}
      candidates={candidates}
      evaluationHref={evaluationHref}
      onClose={onClose}
      onVersionMissing={onVersionMissing}
    />
  );
}

function renderDialog(candidates: SelectedCandidate[], minimumYears: number | null = MINIMUM_YEARS) {
  const onClose = vi.fn();
  const onVersionMissing = vi.fn();
  const view = render(dialogElement(candidates, minimumYears, onClose, onVersionMissing));
  return { ...view, onClose, onVersionMissing, dialog: screen.getByRole("dialog", { name: "Comparison" }) };
}

async function renderLoaded(
  candidates: SelectedCandidate[],
  columns: ComparisonColumn[] = candidates.map((item) => comparisonColumn(item)),
  minimumYears: number | null = MINIMUM_YEARS,
) {
  api.getComparison.mockResolvedValue(comparison(columns));
  const view = renderDialog(candidates, minimumYears);
  await screen.findByRole("region", { name: "Comparison" });
  return view;
}

// The selected candidates with these scores, in selection order.
function scoredColumns(candidates: SelectedCandidate[], scores: number[]): ComparisonColumn[] {
  return candidates.map((item, index) => comparisonColumn(item, { score: scores[index] }));
}

// The candidate cards, in the order shown.
function cards(): HTMLElement[] {
  return within(screen.getByRole("region", { name: "Comparison" })).getAllByRole("group");
}

function cardNames(): string[] {
  return cards().map((card) => within(card).getByRole("heading", { level: 3 }).textContent ?? "");
}

// The card's description for screen readers (aria-describedby).
function description(element: HTMLElement): string {
  const ids = element.getAttribute("aria-describedby") ?? "";
  return ids
    .split(" ")
    .map((id) => document.getElementById(id)?.textContent ?? "")
    .join(" ");
}

// The card's parts in the grid's rows, without the badge and the hidden description.
function cardParts(card: HTMLElement): string[] {
  return Array.from(card.children)
    .filter((child) => !child.classList.contains("visually-hidden") && !child.classList.contains(styles.topBadge))
    .map((child) => child.className);
}

function rowLabels(card: HTMLElement): string[] {
  return Array.from(card.querySelectorAll(`.${styles.rowLabel}`)).map((label) => label.textContent ?? "");
}

function badges(): HTMLElement[] {
  return cards().flatMap((card) => Array.from(card.querySelectorAll<HTMLElement>(`.${styles.topBadge}`)));
}

function detailsButton(card: HTMLElement): HTMLElement {
  return within(card).getByRole("button", { name: /details for/ });
}

describe("ComparisonDialog: loading (S7-B5, S7-B10)", () => {
  it("asks once with the ids in selection order and shows one skeleton card per candidate", () => {
    api.getComparison.mockReturnValue(new Promise(() => {}));
    const candidates = selectedCandidates(MAX_COMPARE_CANDIDATES);

    const { dialog } = renderDialog(candidates);

    expect(api.getComparison).toHaveBeenCalledTimes(1);
    expect(api.getComparison).toHaveBeenCalledWith("role-1", 2, candidates.map((item) => item.candidateId));
    expect(within(dialog).getByText("Loading comparison")).toBeTruthy();
    expect(dialog.querySelectorAll(`.${styles.skeletonCard}`)).toHaveLength(MAX_COMPARE_CANDIDATES);
    expect(within(dialog).getByText(SUBTITLE)).toBeTruthy();
    expect(within(dialog).queryByRole("region", { name: "Comparison" })).toBeNull();
  });

  it("shows the strip's skeleton before the cards on tablet and phone", () => {
    setScreenWidth(834);
    api.getComparison.mockReturnValue(new Promise(() => {}));
    const { dialog } = renderDialog(selectedCandidates(MIN_COMPARE_CANDIDATES + 1));

    expect(dialog.querySelectorAll(`.${styles.skeletonStripItem}`)).toHaveLength(MIN_COMPARE_CANDIDATES + 1);
    expect(dialog.querySelectorAll(`.${styles.skeletonCard}`)).toHaveLength(MIN_COMPARE_CANDIDATES + 1);
  });
});

describe("ComparisonDialog: score order and Top match (S7-B21, D-78)", () => {
  it("asks in selection order and shows the cards highest score first (S7-AC6)", async () => {
    const candidates = selectedCandidates(MIN_COMPARE_CANDIDATES + 1);
    const { dialog } = await renderLoaded(candidates, scoredColumns(candidates, [40, 90, 60]));

    expect(api.getComparison).toHaveBeenCalledWith("role-1", 2, candidates.map((item) => item.candidateId));
    expect(cardNames()).toEqual([candidates[1].name, candidates[2].name, candidates[0].name]);
    expect(within(dialog).getByText(SUBTITLE)).toBeTruthy();
    expect(dialog.getAttribute("aria-describedby")).toBeTruthy();
    expect(screen.getByRole("region", { name: "Comparison" }).getAttribute("tabindex")).toBe("0");
    expect(
      within(dialog).getByText(
        `Evaluations of ${candidates.length} candidates with criteria version 2, ordered by score, highest first`,
      ),
    ).toBeTruthy();
  });

  it("reads 62, 81, 81, 40 as 81, 81, 62, 40 with both 81s top matches, ranked (S7-AC24)", async () => {
    const candidates = selectedCandidates(MAX_COMPARE_CANDIDATES);
    await renderLoaded(candidates, scoredColumns(candidates, [62, 81, 81, 40]));

    expect(cardNames()).toEqual([candidates[1].name, candidates[2].name, candidates[0].name, candidates[3].name]);
    expect(cards().map(description)).toEqual([
      "Rank 1 of 4, top match",
      "Rank 2 of 4, top match",
      "Rank 3 of 4",
      "Rank 4 of 4",
    ]);
    expect(cards().map((card) => card.classList.contains(styles.topMatch))).toEqual([true, true, false, false]);
    expect(badges().map((badge) => badge.textContent)).toEqual(["Top match", "Top match"]);
    // The badge is hidden from screen readers: the description says "top match".
    for (const badge of badges()) expect(badge.getAttribute("aria-hidden")).toBe("true");
  });

  it("marks no card when every score is equal, and keeps the selection order", async () => {
    const candidates = selectedCandidates(MIN_COMPARE_CANDIDATES + 1);
    await renderLoaded(candidates, scoredColumns(candidates, [70, 70, 70]));

    expect(cardNames()).toEqual(candidates.map((item) => item.name));
    expect(badges()).toHaveLength(0);
    expect(cards().map(description)).toEqual(["Rank 1 of 3", "Rank 2 of 3", "Rank 3 of 3"]);
    expect(cards().some((card) => card.classList.contains(styles.topMatch))).toBe(false);
  });

  it("shows the AI notice, announces the order, and picks or recommends no one (S7-AC10)", async () => {
    const candidates = selectedCandidates(MIN_COMPARE_CANDIDATES + 1);
    const { dialog } = await renderLoaded(candidates, scoredColumns(candidates, [40, 90, 60]));

    expect(within(dialog).getByText("AI-generated assessments. The decision is yours.")).toBeTruthy();
    await waitFor(() =>
      expect(
        within(dialog).getByText(`Comparison of ${candidates.length} candidates loaded, highest score first.`).getAttribute("aria-live"),
      ).toBe("polite"),
    );
    expect(dialog.textContent).not.toMatch(/\b(best|winner|recommended|hire)\b/i);
  });
});

describe("ComparisonDialog: the cards on desktop (S7-B19, S7-AC21, S7-AC23)", () => {
  it.each([MIN_COMPARE_CANDIDATES, MIN_COMPARE_CANDIDATES + 1, MAX_COMPARE_CANDIDATES])(
    "shows %i cards on one grid with the row labels, each with the same parts in the same order",
    async (count) => {
      const candidates = selectedCandidates(count);
      const { dialog } = await renderLoaded(candidates);

      expect(cards()).toHaveLength(count);
      const partsOfFirst = cardParts(cards()[0]);
      expect(partsOfFirst).toEqual([styles.cardHead, styles.row, styles.row, styles.row, styles.details]);
      for (const card of cards()) {
        expect(cardParts(card)).toEqual(partsOfFirst);
        expect(rowLabels(card)).toEqual(["Experience", "Gaps", "Strengths"]);
        // The ring, then the name and the email, at the start of every head.
        const who = card.querySelector(`.${styles.who}`) as HTMLElement;
        expect(who.firstElementChild?.getAttribute("role")).toBe("img");
        expect(who.querySelector("h3")?.nextElementSibling?.className).toBe(styles.email);
      }
      const labelColumn = dialog.querySelector(`.${styles.rowLabels}`) as HTMLElement;
      expect(labelColumn.getAttribute("aria-hidden")).toBe("true");
      expect(Array.from(labelColumn.querySelectorAll(`.${styles.rowLabelCell}`), (cell) => cell.textContent)).toEqual([
        "Experience",
        "Gaps",
        "Strengths",
        "Details",
      ]);
      const body = cards()[0].closest(`.${styles.body}`) as HTMLElement;
      expect(body.style.getPropertyValue("--compare-columns")).toBe(String(count));
      expect(screen.queryByRole("list", { name: "Candidates by score, highest first" })).toBeNull();
    },
  );

  it("shows name, email, score and label, years, and the Details parts of each candidate (S7-AC7)", async () => {
    const [first, second] = selectedCandidates(MIN_COMPARE_CANDIDATES);
    await renderLoaded([first, second], [
      comparisonColumn(first, { score: 82, fitLabel: "strong", estimatedYears: 1 }),
      comparisonColumn(second, { score: 41, fitLabel: "weak", estimatedYears: 9, evaluatedAt: "2026-10-18T14:30:00Z" }),
    ]);

    const [strong, weak] = cards();
    expect(within(strong).getByText(first.email)).toBeTruthy();
    expect(within(strong).getByRole("img", { name: "Score 82 out of 100, Strong match" })).toBeTruthy();
    expect(within(strong).getByText("Strong match")).toBeTruthy();
    expect(within(strong).getByText("1 yrs")).toBeTruthy();
    expect(within(weak).getByText("9 yrs")).toBeTruthy();
    expect(within(strong).getAllByText("AI estimate")).toHaveLength(1);
    expect(within(strong).getByText(`Summary of ${first.name}.`)).toBeTruthy();
    expect(within(strong).getByText(`Strength of ${first.name}.`)).toBeTruthy();
    expect(within(strong).getByText(`Gap of ${first.name}.`)).toBeTruthy();
    expect(within(strong).getByText(`Focus for ${first.name}.`)).toBeTruthy();
    expect(within(strong).getByText(formatDateTime("2026-10-16T09:20:00Z"))).toBeTruthy();
    expect(within(weak).getByText(formatDateTime("2026-10-18T14:30:00Z"))).toBeTruthy();
  });

  it.each([
    ["strong", 86, "Strong match"],
    ["possible", 62, "Possible match"],
    ["weak", 31, "Weak match"],
  ] as const)("gives the %s ring and label pill the tone of their fit label (S5-B26, S7-AC23)", async (fit, score, words) => {
    const [first, second] = selectedCandidates(MIN_COMPARE_CANDIDATES);
    await renderLoaded([first, second], [comparisonColumn(first, { score, fitLabel: fit }), comparisonColumn(second, { score: 20, fitLabel: "weak" })]);

    const card = cards()[0];
    const ring = within(card).getByRole("img", { name: `Score ${score} out of 100, ${words}` });
    expect(ring.className).toContain(ringStyles.small);
    expect(ring.className).toContain(ringStyles[fit]);
    expect(within(card).getByText(words).className).toContain(fitStyles[fit]);
  });

  it("names each card by the candidate, adding the email when two names are the same (S7-E7)", async () => {
    const [first, second, third] = selectedCandidates(MIN_COMPARE_CANDIDATES + 1);
    const twin = { ...second, name: first.name };
    await renderLoaded([first, twin, third], [comparisonColumn(first), comparisonColumn(twin), comparisonColumn(third)]);

    expect(cards().map((card) => card.getAttribute("aria-label"))).toEqual([
      `${first.name} (${first.email})`,
      `${first.name} (${twin.email})`,
      third.name,
    ]);
  });

  it("lets a long email break before the @, not in the middle of the address", async () => {
    const [first, second] = selectedCandidates(MIN_COMPARE_CANDIDATES);
    const long = { ...first, email: "maximilian.alexander-worthington@a-very-long-company-domain.example.com" };
    await renderLoaded([long, second], [comparisonColumn(long), comparisonColumn(second)]);

    const email = within(cards()[0]).getByText(long.email);
    expect(email.className).toBe(styles.email);
    const breakPoint = email.querySelector("wbr");
    expect(breakPoint?.previousSibling?.textContent).toBe("maximilian.alexander-worthington");
    expect(breakPoint?.nextSibling?.textContent).toBe("@a-very-long-company-domain.example.com");
    // Only a part longer than the column may break inside itself.
    const moduleCss = readFileSync(resolve(process.cwd(), "src/features/compare/components/Comparison.module.css"), "utf8");
    const emailRule = /\.email \{([^}]*)\}/.exec(moduleCss)?.[1] ?? "";
    expect(emailRule).not.toContain("break-all");
    expect(emailRule).toContain("overflow-wrap: anywhere");
  });

  it("shows the newer-evaluation note only in that candidate's card (S7-AC9)", async () => {
    const [first, second] = selectedCandidates(MIN_COMPARE_CANDIDATES);
    await renderLoaded([first, second], [comparisonColumn(first), comparisonColumn(second, { newerVersion: 4 })]);

    const [firstCard, secondCard] = cards();
    expect(within(firstCard).queryByText(/Newer evaluation exists/)).toBeNull();
    expect(within(secondCard).getByText("Newer evaluation exists (version 4)")).toBeTruthy();
  });

  it("links each card to its evaluation page in a new tab (S7-B14, S7-AC18)", async () => {
    const candidates = selectedCandidates(MIN_COMPARE_CANDIDATES);
    await renderLoaded(candidates);

    for (const candidate of candidates) {
      const link = screen.getByRole("link", { name: `Open evaluation of ${candidate.name} (${candidate.email}), opens in a new tab` });
      expect(link.textContent).toBe("Open evaluation");
      expect(link.getAttribute("href")).toBe(evaluationHref(candidate.candidateId, `e-${candidate.candidateId}`));
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    }
  });

  it("shows stored text as plain text, never as HTML (S7-AC15)", async () => {
    const [first, second] = selectedCandidates(MIN_COMPARE_CANDIDATES);
    const hostile = {
      name: "<b>Bold</b> Name",
      email: "x@example.com<img src=x onerror=alert(1)>",
      summary: "<script>alert(1)</script>Summary",
      strengths: ["<img src=x onerror=alert(2)>"],
      gaps: ["<b>gap</b>: <i>detail</i>"],
      interviewFocus: ["<a href='https://example.com'>focus</a>"],
    };
    const { dialog } = await renderLoaded(
      [{ ...first, name: hostile.name, email: hostile.email }, second],
      [comparisonColumn(first, hostile), comparisonColumn(second)],
    );

    expect(within(dialog).getByText(hostile.name)).toBeTruthy();
    expect(within(dialog).getByText(hostile.summary)).toBeTruthy();
    expect(within(dialog).getByText(hostile.strengths[0])).toBeTruthy();
    expect(within(dialog).getByText("<b>gap</b>")).toBeTruthy();
    expect(dialog.querySelector("script, img, b, i, a[href='https://example.com']")).toBeNull();
  });
});

describe("ComparisonDialog: the Experience row (S7-B22, S7-AC25)", () => {
  async function experienceOf(years: number | null, minimumYears: number | null) {
    const [first, second] = selectedCandidates(MIN_COMPARE_CANDIDATES);
    await renderLoaded([first, second], [comparisonColumn(first, { score: 90, estimatedYears: years }), comparisonColumn(second)], minimumYears);
    return cards()[0].querySelector(`.${styles.experience}`) as HTMLElement;
  }

  it.each([
    [8, MINIMUM_YEARS, "8 yrs, min 5", "lucide-circle-check", "Experience: 8 years, AI estimate, role minimum 5 years, meets the minimum"],
    [3, MINIMUM_YEARS, "3 yrs, min 5", "lucide-circle-x", "Experience: 3 years, AI estimate, role minimum 5 years, below the minimum"],
    [null, MINIMUM_YEARS, "Not estimated, min 5", "lucide-circle-question-mark", "Experience: not estimated, role minimum 5 years"],
  ])("shows %s years against %s as %j with its icon and spoken text", async (years, minimum, shown, icon, spoken) => {
    const row = await experienceOf(years, minimum);

    const visible = row.querySelector(`.${styles.experienceText}`) as HTMLElement;
    expect(visible.textContent).toBe(shown);
    expect(visible.getAttribute("aria-hidden")).toBe("true");
    expect(row.querySelectorAll("svg")[0].getAttribute("class")).toContain(icon);
    expect(within(row).getByText(spoken).className).toBe("visually-hidden");
    expect(within(row).queryAllByText("AI estimate")).toHaveLength(years === null ? 0 : 1);
  });

  it("shows '8 yrs · no minimum' with no icon for a version with no minimum", async () => {
    const row = await experienceOf(8, null);

    expect(row.querySelector(`.${styles.experienceText}`)?.textContent).toBe("8 yrs · no minimum");
    expect(row.querySelector(`.${styles.experienceIcon}`)).toBeNull();
    expect(within(row).getByText("Experience: 8 years, AI estimate, no minimum")).toBeTruthy();
    expect(within(row).getByText("AI estimate")).toBeTruthy();
  });

  it("shows 'Not estimated · no minimum' with no icon (S7-E10)", async () => {
    const row = await experienceOf(null, null);

    expect(row.querySelector(`.${styles.experienceText}`)?.textContent).toBe("Not estimated · no minimum");
    expect(row.querySelector(`.${styles.experienceIcon}`)).toBeNull();
  });
});

describe("ComparisonDialog: the Gaps row (S7-B22, S7-AC26)", () => {
  const longSubject = "S".repeat(GAP_SUBJECT_MAX_LENGTH + 1);
  const gaps = [
    "PostgreSQL: No production use",
    "Note:no colon space",
    `${longSubject}: detail`,
    "No evidence of leading a team of more than three engineers.",
  ];

  async function gapItems() {
    const [first, second] = selectedCandidates(MIN_COMPARE_CANDIDATES);
    await renderLoaded([first, second], [comparisonColumn(first, { score: 90, gaps }), comparisonColumn(second, { gaps: [] })]);
    return within(within(cards()[0]).getByRole("list", { name: "Gaps" })).getAllByRole("listitem");
  }

  it("shows a short subject as a chip with the rest below it, read whole", async () => {
    const [subjectGap] = await gapItems();

    const chip = subjectGap.querySelector(`.${styles.subjectChip}`) as HTMLElement;
    expect(chip.firstChild?.textContent).toBe("PostgreSQL");
    expect(chip.nextElementSibling?.textContent).toBe("No production use");
    expect(subjectGap.textContent).toBe("PostgreSQL: No production use");
  });

  it("shows the other gaps whole with no chip", async () => {
    const [, ...others] = await gapItems();

    expect(others.map((item) => item.textContent)).toEqual(gaps.slice(1));
    for (const item of others) expect(item.querySelector(`.${styles.subjectChip}`)).toBeNull();
  });

  it("shows No gaps identified for an empty list (S7-E9)", async () => {
    await gapItems();

    expect(within(cards()[1]).getByText("No gaps identified")).toBeTruthy();
    expect(within(cards()[1]).queryByRole("list", { name: "Gaps" })).toBeNull();
  });
});

describe("ComparisonDialog: Strengths and Details (S7-B22, S7-AC27)", () => {
  const strengths = Array.from({ length: COMPARE_STRENGTHS_VISIBLE + 2 }, (_, index) => `Strength ${index + 1}`);

  async function renderWithStrengths() {
    const [first, second] = selectedCandidates(MIN_COMPARE_CANDIDATES);
    await renderLoaded([first, second], [
      comparisonColumn(first, { score: 90, strengths }),
      comparisonColumn(second, { strengths: [], summary: "", interviewFocus: [] }),
    ]);
    return { first, second };
  }

  function strengthItems(card: HTMLElement): string[] {
    return within(within(card).getByRole("list", { name: "Strengths" }))
      .getAllByRole("listitem")
      .map((item) => item.textContent ?? "");
  }

  it("shows the first COMPARE_STRENGTHS_VISIBLE strengths, then all with Show all N, and fewer again", async () => {
    await renderWithStrengths();
    const card = cards()[0];

    expect(strengthItems(card)).toEqual(strengths.slice(0, COMPARE_STRENGTHS_VISIBLE));
    const more = within(card).getByRole("button", { name: `Show all ${strengths.length}` });
    expect(more.getAttribute("aria-expanded")).toBe("false");
    expect(more.getAttribute("aria-controls")).toBe(within(card).getByRole("list", { name: "Strengths" }).id);

    fireEvent.click(more);
    expect(strengthItems(card)).toEqual(strengths);
    expect(more.textContent).toBe("Show fewer");
    expect(more.getAttribute("aria-expanded")).toBe("true");

    fireEvent.click(more);
    expect(strengthItems(card)).toEqual(strengths.slice(0, COMPARE_STRENGTHS_VISIBLE));
  });

  it("shows no Show all with COMPARE_STRENGTHS_VISIBLE strengths or fewer, and a text for none", async () => {
    await renderWithStrengths();
    const card = cards()[1];

    expect(within(card).queryByRole("button", { name: /Show all/ })).toBeNull();
    expect(within(card).getByText("No strengths identified")).toBeTruthy();
  });

  it("opens Details of one card only, with its summary, focus areas, and date, named by the candidate", async () => {
    const { first, second } = await renderWithStrengths();
    const [firstCard, secondCard] = cards();
    const firstButton = detailsButton(firstCard);
    const panel = document.getElementById(firstButton.getAttribute("aria-controls") ?? "") as HTMLElement;

    expect(firstButton.getAttribute("aria-label")).toBe(`Show details for ${first.name}`);
    expect(firstButton.textContent).toBe("Show details");
    expect(firstButton.getAttribute("aria-expanded")).toBe("false");
    expect(panel.hasAttribute("data-open")).toBe(false);
    expect(within(panel).getByText(`Summary of ${first.name}.`)).toBeTruthy();
    expect(within(panel).getByText(`Focus for ${first.name}.`)).toBeTruthy();
    expect(within(panel).getByRole("heading", { level: 4, name: "Evaluated" })).toBeTruthy();
    expect(within(panel).getByText(formatDateTime("2026-10-16T09:20:00Z"))).toBeTruthy();

    fireEvent.click(firstButton);
    expect(firstButton.getAttribute("aria-expanded")).toBe("true");
    expect(firstButton.getAttribute("aria-label")).toBe(`Hide details for ${first.name}`);
    expect(firstButton.textContent).toBe("Hide details");
    expect(panel.hasAttribute("data-open")).toBe(true);
    const secondButton = detailsButton(secondCard);
    expect(secondButton.getAttribute("aria-label")).toBe(`Show details for ${second.name}`);
    expect(secondButton.getAttribute("aria-expanded")).toBe("false");
    expect(within(secondCard).getByText("No summary")).toBeTruthy();
    expect(within(secondCard).getByText("No interview focus areas")).toBeTruthy();
  });

  it("opens Details over the panel durations, a named exception that reduced motion makes instant (NFR-28)", () => {
    const moduleCss = readFileSync(resolve(process.cwd(), "src/features/compare/components/Comparison.module.css"), "utf8");
    const tokensCss = readFileSync(resolve(process.cwd(), "src/styles/tokens.css"), "utf8");

    expect(moduleCss).toMatch(/\.detailsPanel \{[^}]*grid-template-rows var\(--tl-dur-panel-exit\)/);
    expect(moduleCss).toMatch(/\.detailsPanel\[data-open\] \{[^}]*grid-template-rows var\(--tl-dur-panel\)/);
    // Under reduced motion only opacity and colour transitions are left.
    const reduced = /prefers-reduced-motion: reduce\)[\s\S]*?transition-property: ([^!;]+)/.exec(tokensCss)?.[1] ?? "";
    expect(reduced).not.toContain("grid-template-rows");
    expect(reduced).not.toContain("visibility");
  });
});

describe("ComparisonDialog: tablet and phone, the score strip and stacked cards (S7-B12, S7-B20, S7-B23)", () => {
  const scrollIntoView = vi.fn();

  beforeEach(() => {
    Element.prototype.scrollIntoView = scrollIntoView;
  });

  afterEach(() => {
    scrollIntoView.mockReset();
    Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  });

  function strip(): HTMLElement {
    return screen.getByRole("list", { name: "Candidates by score, highest first" });
  }

  function stripButtons(): HTMLElement[] {
    return within(strip()).getAllByRole("button");
  }

  // The visible names, without the score inside each ring.
  function stripNameTexts(): string[] {
    return stripButtons().map((button) => button.querySelector(`.${styles.stripName}`)?.textContent ?? "");
  }

  it.each([834, 360])("shows the strip and then every card stacked at %ipx (S7-AC16, S7-AC21)", async (width) => {
    setScreenWidth(width);
    const candidates = selectedCandidates(MAX_COMPARE_CANDIDATES);
    await renderLoaded(candidates, scoredColumns(candidates, [62, 81, 81, 40]));

    expect(stripButtons()).toHaveLength(MAX_COMPARE_CANDIDATES);
    expect(cards()).toHaveLength(MAX_COMPARE_CANDIDATES);
    expect(strip().compareDocumentPosition(cards()[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The strip is in the cards' order.
    expect(stripNameTexts()).toEqual(cardNames().map((name) => name.split(" ")[0]));
  });

  it("names each strip item with the score, the fit label, and top match (S7-AC28)", async () => {
    setScreenWidth(360);
    const candidates = selectedCandidates(MIN_COMPARE_CANDIDATES + 1);
    await renderLoaded(candidates, [
      comparisonColumn(candidates[0], { score: 62, fitLabel: "possible" }),
      comparisonColumn(candidates[1], { score: 81, fitLabel: "strong" }),
      comparisonColumn(candidates[2], { score: 40, fitLabel: "weak" }),
    ]);

    expect(stripButtons().map((button) => button.getAttribute("aria-label"))).toEqual([
      `${candidates[1].name}: Score 81 out of 100, Strong match, top match`,
      `${candidates[0].name}: Score 62 out of 100, Possible match`,
      `${candidates[2].name}: Score 40 out of 100, Weak match`,
    ]);
    expect(stripButtons().map((button) => button.querySelector(`.${styles.stripMarker}`) !== null)).toEqual([true, false, false]);
  });

  it("scrolls to the chosen candidate's card and moves focus to its name (S7-AC28)", async () => {
    setScreenWidth(834);
    const candidates = selectedCandidates(MIN_COMPARE_CANDIDATES + 1);
    await renderLoaded(candidates, scoredColumns(candidates, [40, 90, 60]));

    fireEvent.click(stripButtons()[2]);

    const card = cards()[2];
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView.mock.contexts[0]).toBe(card);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "start" });
    expect(document.activeElement).toBe(within(card).getByRole("heading", { level: 3, name: candidates[0].name }));
  });

  it.each([
    [["Anna Kowalski", "Omar Haddad"], ["Anna", "Omar"]],
    [["Anna Kowalski", "Anna Lee"], ["Anna K.", "Anna L."]],
    [["Anna Kowalski", "Anna Kim", "Omar Haddad"], ["Anna K. · anna.1", "Anna K. · anna.2", "Omar"]],
  ])("names the strip items for %j as %j, with no pressed state (S7-AC22)", async (names, expected) => {
    setScreenWidth(360);
    const candidates = names.map((name, index) => ({
      candidateId: `c-${index + 1}`,
      name,
      email: `${name.split(" ")[0].toLowerCase()}.${index + 1}@example.com`,
    }));
    await renderLoaded(candidates);

    expect(stripNameTexts()).toEqual(expected);
    for (const button of stripButtons()) expect(button.hasAttribute("aria-pressed")).toBe(false);
  });

  it("makes every strip item at least 44px high (S7-AC22)", () => {
    const moduleCss = readFileSync(resolve(process.cwd(), "src/features/compare/components/Comparison.module.css"), "utf8");
    const tokensCss = readFileSync(resolve(process.cwd(), "src/styles/tokens.css"), "utf8");

    expect(moduleCss).toMatch(/\.stripButton \{[^}]*min-height: var\(--tl-control-h-md\);/);
    expect(tokensCss).toMatch(/--tl-control-h-md: 44px;/);
  });

  it("keeps Tab inside the dialog through the strip, and Escape closes it", async () => {
    setScreenWidth(360);
    const { dialog, onClose } = await renderLoaded(selectedCandidates(MIN_COMPARE_CANDIDATES));
    const close = within(dialog).getByRole("button", { name: "Close comparison" });
    const lastDetails = within(dialog).getAllByRole("button", { name: /details for/ }).at(-1) as HTMLElement;

    lastDetails.focus();
    fireEvent.keyDown(dialog, { key: "Tab" });
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(lastDetails);

    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(onClose).toHaveBeenCalledWith([]);
  });

  it("shows no strip when only the error is shown", async () => {
    setScreenWidth(360);
    api.getComparison.mockRejectedValue(new ApiError("network"));
    renderDialog(selectedCandidates(MIN_COMPARE_CANDIDATES));

    await screen.findByRole("alert");
    expect(screen.queryByRole("list", { name: "Candidates by score, highest first" })).toBeNull();
  });
});

describe("ComparisonDialog: the rings play on every open (S7-B24, S7-AC29)", () => {
  // The motion tokens as the app defines them, read from tokens.css, so no timing is copied here.
  const tokensCss = readFileSync(resolve(process.cwd(), "src/styles/tokens.css"), "utf8");
  const MOTION_TOKENS = ["--tl-dur-ring", "--tl-ease-ring", "--tl-stagger"];

  function tokenValue(name: string): string {
    return new RegExp(`${name}\\s*:\\s*([^;]+);`).exec(tokensCss)?.[1].trim() ?? "";
  }

  // Desktop width; reduced motion as asked.
  function setMotion(isReduced: boolean) {
    window.matchMedia = vi.fn(
      (query: string) =>
        ({
          matches: query.includes("reduce") ? isReduced : false,
          media: query,
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList,
    );
  }

  beforeEach(() => {
    for (const name of MOTION_TOKENS) document.documentElement.style.setProperty(name, tokenValue(name));
  });

  afterEach(() => {
    vi.useRealTimers();
    for (const name of MOTION_TOKENS) document.documentElement.style.removeProperty(name);
    Reflect.deleteProperty(window, "matchMedia");
  });

  function shownNumbers(): number[] {
    return cards().map((card) => Number(within(card).getByTestId("score-ring-number").textContent));
  }

  function fills(): SVGElement[] {
    return cards().map((card) => card.querySelector("[data-testid='score-ring-fill']") as SVGElement);
  }

  async function openOnce(candidates: SelectedCandidate[], columns: ComparisonColumn[]) {
    api.getComparison.mockResolvedValue(comparison(columns));
    const view = render(dialogElement(candidates, MINIMUM_YEARS));
    await act(async () => {});
    return view;
  }

  it("fills and counts every ring again on the second open, each column one stagger later", async () => {
    setMotion(false);
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
    const candidates = selectedCandidates(MIN_COMPARE_CANDIDATES + 1);
    const columns = scoredColumns(candidates, [40, 90, 60]);

    for (let open = 0; open < 2; open += 1) {
      const view = await openOnce(candidates, columns);
      expect(shownNumbers()).toEqual([0, 0, 0]);
      for (const fill of fills()) expect(fill.getAttribute("class")).toContain(ringStyles.fillAnimated);
      expect(fills().map((fill) => fill.style.getPropertyValue("--ring-stagger-index"))).toEqual(["0", "1", "2"]);

      act(() => {
        vi.advanceTimersByTime(10_000);
      });
      expect(shownNumbers()).toEqual([90, 60, 40]);
      view.unmount();
    }
  });

  it("shows every ring full and every number final at once under reduced motion", async () => {
    setMotion(true);
    const candidates = selectedCandidates(MIN_COMPARE_CANDIDATES + 1);
    await openOnce(candidates, scoredColumns(candidates, [40, 90, 60]));

    expect(shownNumbers()).toEqual([90, 60, 40]);
  });
});

describe("ComparisonDialog: error (S7-E5)", () => {
  it("shows the error with Try again, which asks again with the same ids", async () => {
    const candidates = selectedCandidates(MIN_COMPARE_CANDIDATES);
    api.getComparison.mockRejectedValueOnce(new ApiError("network"));
    renderDialog(candidates);

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText("Comparison couldn’t be loaded")).toBeTruthy();
    expect(within(alert).getByText("The connection was interrupted before the comparison arrived. Nothing has been lost.")).toBeTruthy();

    api.getComparison.mockResolvedValueOnce(comparison(candidates.map((item) => comparisonColumn(item))));
    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));

    await screen.findByRole("region", { name: "Comparison" });
    expect(api.getComparison).toHaveBeenCalledTimes(2);
    expect(api.getComparison.mock.calls[1]).toEqual(api.getComparison.mock.calls[0]);
  });

  it("shows the error state for a refused list of ids (422)", async () => {
    api.getComparison.mockRejectedValue(new ApiError("validation_failed", [{ field: "candidate_id", rule: "too_many" }]));
    const { onVersionMissing } = renderDialog(selectedCandidates(MIN_COMPARE_CANDIDATES));

    expect(await screen.findByText("Comparison couldn’t be loaded")).toBeTruthy();
    expect(onVersionMissing).not.toHaveBeenCalled();
  });

  it("hands Not found to the page instead of showing an error (S7-B11, S7-E12)", async () => {
    api.getComparison.mockRejectedValue(new ApiError("not_found"));
    const { onVersionMissing } = renderDialog(selectedCandidates(MIN_COMPARE_CANDIDATES));

    await waitFor(() => expect(onVersionMissing).toHaveBeenCalledTimes(1));
    expect(screen.queryByText("Comparison couldn’t be loaded")).toBeNull();
  });

  it("shows nothing new when the session has expired (S7-E11)", async () => {
    api.getComparison.mockRejectedValue(new SessionExpiredError());
    renderDialog(selectedCandidates(MIN_COMPARE_CANDIDATES));

    await waitFor(() => expect(api.getComparison).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText("Loading comparison")).toBeTruthy();
  });
});

describe("ComparisonDialog: removed candidates (S7-B10, S7-AC12)", () => {
  it("names a removed candidate with the name kept in the selection and compares the rest", async () => {
    const candidates = selectedCandidates(MAX_COMPARE_CANDIDATES);
    const [first, gone, ...rest] = candidates;
    api.getComparison.mockResolvedValue(
      comparison([first, ...rest].map((item) => comparisonColumn(item)), { removedCandidateIds: [gone.candidateId] }),
    );
    const { onClose } = renderDialog(candidates);

    const notice = await screen.findByText(`${gone.name} is no longer available and was removed from the comparison.`);
    expect(notice.closest("[role='status']")).not.toBeNull();
    expect(cardNames()).toEqual([first, ...rest].map((item) => item.name));
    expect(cards().map(description)).toEqual(["Rank 1 of 3", "Rank 2 of 3", "Rank 3 of 3"]);

    fireEvent.click(screen.getByRole("button", { name: "Close comparison" }));
    expect(onClose).toHaveBeenCalledWith([gone.candidateId]);
  });

  it("shows a message and Close instead of a comparison when too few are left", async () => {
    const candidates = selectedCandidates(MIN_COMPARE_CANDIDATES);
    const removed = candidates.slice(MIN_COMPARE_CANDIDATES - 1).map((item) => item.candidateId);
    api.getComparison.mockResolvedValue(comparison([], { status: "tooFewLeft", removedCandidateIds: removed }));
    const { onClose, dialog } = renderDialog(candidates);

    expect(
      await within(dialog).findByText(`Fewer than ${MIN_COMPARE_CANDIDATES} candidates are left, so there is nothing to compare.`),
    ).toBeTruthy();
    expect(within(dialog).queryByRole("region", { name: "Comparison" })).toBeNull();
    expect(within(dialog).queryByText("AI-generated assessments. The decision is yours.")).toBeNull();

    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledWith(removed);
  });
});

describe("ComparisonDialog: closing and focus (S7-B12, NFR-22)", () => {
  it("closes with the close button and with Escape, with nothing removed", async () => {
    const { onClose, dialog } = await renderLoaded(selectedCandidates(MIN_COMPARE_CANDIDATES));

    fireEvent.keyDown(dialog, { key: "Escape" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Close comparison" }));

    expect(onClose).toHaveBeenCalledTimes(2);
    expect(onClose).toHaveBeenNthCalledWith(1, []);
    expect(onClose).toHaveBeenNthCalledWith(2, []);
  });

  it("keeps Tab inside the dialog, through the scroll area, the links, and the card buttons", async () => {
    const { dialog } = await renderLoaded(selectedCandidates(MIN_COMPARE_CANDIDATES));
    const lastButton = within(dialog).getAllByRole("button", { name: /details for/ }).at(-1) as HTMLElement;

    lastButton.focus();
    fireEvent.keyDown(dialog, { key: "Tab" });
    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Close comparison" }));

    fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(lastButton);
  });

  it("keeps the card names out of the Tab order; only the strip moves focus to them", async () => {
    await renderLoaded(selectedCandidates(MIN_COMPARE_CANDIDATES));

    for (const card of cards()) expect(within(card).getByRole("heading", { level: 3 }).getAttribute("tabindex")).toBe("-1");
  });
});
