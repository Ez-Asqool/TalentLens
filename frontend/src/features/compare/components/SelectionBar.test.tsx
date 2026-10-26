import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MAX_COMPARE_CANDIDATES, MIN_COMPARE_CANDIDATES } from "@/lib/constants";
import type { ScreenLayout } from "@/lib/useScreenLayout";
import { SelectionBar } from "./SelectionBar";

const SELECT_HINT = `Select ${MIN_COMPARE_CANDIDATES} to ${MAX_COMPARE_CANDIDATES} candidates to compare.`;
const LIMIT = `You can compare up to ${MAX_COMPARE_CANDIDATES} candidates.`;
const TOO_FEW_IN_VERSION = `At least ${MIN_COMPARE_CANDIDATES} candidates are needed to compare.`;
const VERSION_CANDIDATES = MAX_COMPARE_CANDIDATES + 2;

type BarOptions = {
  selectedCount?: number;
  notShownCount?: number;
  versionCandidateCount?: number;
  isLimitShown?: boolean;
  announcement?: string;
  layout?: ScreenLayout;
};

function renderBar(options: BarOptions = {}) {
  const onClear = vi.fn();
  const onCompare = vi.fn();
  render(
    <SelectionBar
      selectedCount={options.selectedCount ?? 0}
      notShownCount={options.notShownCount ?? 0}
      versionCandidateCount={options.versionCandidateCount ?? VERSION_CANDIDATES}
      isLimitShown={options.isLimitShown ?? false}
      announcement={options.announcement ?? ""}
      layout={options.layout ?? "desktop"}
      onClear={onClear}
      onCompare={onCompare}
    />,
  );
  return { onClear, onCompare };
}

function compareButton() {
  return screen.getByRole("button", { name: /Compare/ });
}

function describedText(element: HTMLElement): string | null {
  const id = element.getAttribute("aria-describedby");
  return id ? (document.getElementById(id)?.textContent ?? null) : null;
}

describe("SelectionBar (S7-B2, S7-B3)", () => {
  it("is a labelled group with the count, Clear selection, and Compare", () => {
    renderBar({ selectedCount: MIN_COMPARE_CANDIDATES });

    const group = screen.getByRole("group", { name: "Selection for comparison" });
    expect(within(group).getByText(`${MIN_COMPARE_CANDIDATES} selected`)).toBeTruthy();
    expect(within(group).getByRole("button", { name: "Clear selection" })).toBeTruthy();
    expect(within(group).getByRole("button", { name: /Compare/ })).toBeTruthy();
  });

  it("keeps Compare unavailable below MIN_COMPARE_CANDIDATES, focusable, with the hint read out (S7-AC2)", () => {
    for (let count = 0; count < MIN_COMPARE_CANDIDATES; count += 1) {
      const { onCompare } = renderBar({ selectedCount: count });
      const button = compareButton();

      expect(button.getAttribute("aria-disabled")).toBe("true");
      expect(button.hasAttribute("disabled")).toBe(false);
      button.focus();
      expect(document.activeElement).toBe(button);
      expect(describedText(button)).toBe(SELECT_HINT);
      fireEvent.click(button);
      expect(onCompare).not.toHaveBeenCalled();
      cleanup();
    }
  });

  it("makes Compare available from MIN_COMPARE_CANDIDATES to MAX_COMPARE_CANDIDATES, with no hint (S7-AC2)", () => {
    for (let count = MIN_COMPARE_CANDIDATES; count <= MAX_COMPARE_CANDIDATES; count += 1) {
      const { onCompare } = renderBar({ selectedCount: count });
      const button = compareButton();

      expect(button.getAttribute("aria-disabled")).toBeNull();
      expect(screen.queryByText(SELECT_HINT)).toBeNull();
      fireEvent.click(button);
      expect(onCompare).toHaveBeenCalledTimes(1);
      cleanup();
    }
  });

  it("shows the limit message instead of a hint, and Compare reads it (S7-B3, S7-AC3)", () => {
    renderBar({ selectedCount: MAX_COMPARE_CANDIDATES, isLimitShown: true });

    expect(screen.getByText(LIMIT)).toBeTruthy();
    expect(compareButton().getAttribute("aria-disabled")).toBeNull();
    expect(describedText(compareButton())).toBe(LIMIT);
  });

  it("explains that a version with too few candidates cannot be compared (S7-E1)", () => {
    renderBar({ selectedCount: MIN_COMPARE_CANDIDATES - 1, versionCandidateCount: MIN_COMPARE_CANDIDATES - 1 });

    expect(screen.getByText(TOO_FEW_IN_VERSION)).toBeTruthy();
    expect(screen.queryByText(SELECT_HINT)).toBeNull();
    expect(compareButton().getAttribute("aria-disabled")).toBe("true");
    expect(describedText(compareButton())).toBe(TOO_FEW_IN_VERSION);
  });

  it("adds how many selected candidates are not shown on this page (S7-B4, S7-E2)", () => {
    renderBar({ selectedCount: MIN_COMPARE_CANDIDATES + 1, notShownCount: 1 });

    expect(screen.getByText(`${MIN_COMPARE_CANDIDATES + 1} selected`)).toBeTruthy();
    expect(screen.getByText("· 1 not shown on this page")).toBeTruthy();
  });

  it("does not mention hidden candidates when all are on screen", () => {
    renderBar({ selectedCount: MIN_COMPARE_CANDIDATES });
    expect(screen.queryByText(/not shown on this page/)).toBeNull();
  });

  it("disables Clear selection when nothing is selected and clears otherwise", () => {
    renderBar({ selectedCount: 0 });
    expect((screen.getByRole("button", { name: "Clear selection" }) as HTMLButtonElement).disabled).toBe(true);
    cleanup();

    const { onClear } = renderBar({ selectedCount: 1 });
    fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it("puts the announcement in a polite live region", () => {
    renderBar({ selectedCount: 1, announcement: "1 selected." });

    const region = screen.getByText("1 selected.");
    expect(region.getAttribute("aria-live")).toBe("polite");
  });

  it("puts the not-shown count on its own line on mobile, with the same rules", () => {
    renderBar({ selectedCount: MIN_COMPARE_CANDIDATES - 1, notShownCount: 1, layout: "mobile" });

    expect(screen.getByText("1 not shown on this page")).toBeTruthy();
    expect(screen.getByRole("group", { name: "Selection for comparison" })).toBeTruthy();
    expect(compareButton().getAttribute("aria-disabled")).toBe("true");
    expect(describedText(compareButton())).toBe(SELECT_HINT);
  });
});
