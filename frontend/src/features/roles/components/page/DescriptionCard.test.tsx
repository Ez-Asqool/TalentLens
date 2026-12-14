import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ROLE_DESCRIPTION_STACKED_LINES } from "@/lib/constants";
import { DescriptionCard } from "./RoleDetails";
import styles from "./RolePageView.module.css";

// jsdom has no layout: the region's heights are set by each test, and the observer is a fake
// whose callback the test fires, as a browser would on a resize (UI-B14, D-89).
const TEXT_ID = "role-description-text";
const heights = { scroll: 0, client: 0 };
const observers: FakeResizeObserver[] = [];

class FakeResizeObserver {
  readonly observed: Element[] = [];
  constructor(private readonly callback: () => void) {
    observers.push(this);
  }
  observe(element: Element) {
    this.observed.push(element);
  }
  disconnect() {
    this.observed.length = 0;
  }
  fire() {
    this.callback();
  }
}

function regionHeights(element: Element, kind: "scroll" | "client"): number {
  return element.id === TEXT_ID ? heights[kind] : 0;
}

beforeEach(() => {
  observers.length = 0;
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.spyOn(Element.prototype, "scrollHeight", "get").mockImplementation(function (this: Element) {
    return regionHeights(this, "scroll");
  });
  vi.spyOn(Element.prototype, "clientHeight", "get").mockImplementation(function (this: Element) {
    return regionHeights(this, "client");
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function setHeights(scroll: number, client: number) {
  heights.scroll = scroll;
  heights.client = client;
}

function fireResize() {
  act(() => observers.forEach((observer) => observer.fire()));
}

function renderCard(description: string) {
  return render(<DescriptionCard description={description} className="" />);
}

function textRegion(): HTMLElement {
  const region = document.getElementById(TEXT_ID);
  if (!region) throw new Error("The description text region is missing.");
  return region;
}

function toggle() {
  return screen.queryByRole("button", { name: /^Show (more|less)$/ });
}

const SHORT = "Backend engineer for our scheduling platform.";
const LONG = "We are looking for a senior backend engineer.\n\nYou will own the APIs.\n\n".repeat(20);

describe("Description card height and Show more (UI-B14, UI-AC14 to UI-AC16)", () => {
  it("shows no toggle when the text fits (UI-AC14)", () => {
    setHeights(96, 96);
    renderCard(SHORT);

    expect(toggle()).toBeNull();
    expect(textRegion().textContent).toBe(SHORT);
    expect(textRegion().className).toContain(styles.descriptionClamp);
    expect(textRegion().hasAttribute("data-clipped")).toBe(false);
  });

  it("shows Show more, with aria-expanded and aria-controls, when the text is cut off (UI-AC14, UI-AC15)", () => {
    setHeights(900, 120);
    renderCard(LONG);

    const button = toggle();
    expect(button?.textContent).toBe("Show more");
    expect(button?.tagName).toBe("BUTTON");
    expect(button?.getAttribute("type")).toBe("button");
    expect(button?.getAttribute("aria-expanded")).toBe("false");
    expect(button?.getAttribute("aria-controls")).toBe(TEXT_ID);
    expect(textRegion().hasAttribute("data-clipped")).toBe(true);
  });

  it("keeps the full text in the DOM, collapsed and expanded, never hidden (UI-AC15)", () => {
    setHeights(900, 120);
    renderCard(LONG);

    expect(textRegion().textContent).toBe(LONG);
    expect(textRegion().getAttribute("aria-hidden")).toBeNull();
    fireEvent.click(toggle()!);
    expect(textRegion().textContent).toBe(LONG);
  });

  it("switches Show more and Show less, keeps focus on the same button, and drops the clamp when expanded (UI-AC15)", () => {
    setHeights(900, 120);
    renderCard(LONG);
    const button = toggle()!;
    button.focus();

    fireEvent.click(button);
    expect(toggle()).toBe(button);
    expect(document.activeElement).toBe(button);
    expect(button.textContent).toBe("Show less");
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(textRegion().className).not.toContain(styles.descriptionClamp);
    expect(textRegion().hasAttribute("data-clipped")).toBe(false);

    fireEvent.click(button);
    expect(document.activeElement).toBe(button);
    expect(button.textContent).toBe("Show more");
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(textRegion().className).toContain(styles.descriptionClamp);
  });

  it("measures again on resize: the toggle appears when the region becomes too small and goes when it fits (UI-AC14)", () => {
    setHeights(96, 96);
    renderCard(LONG);
    expect(toggle()).toBeNull();
    expect(observers.at(-1)?.observed).toContain(textRegion());

    setHeights(400, 120);
    fireResize();
    expect(toggle()?.textContent).toBe("Show more");

    setHeights(400, 400);
    fireResize();
    expect(toggle()).toBeNull();
  });

  it("measures again when the description changes (UI-AC14)", () => {
    setHeights(900, 120);
    const { rerender } = renderCard(LONG);
    expect(toggle()).not.toBeNull();

    setHeights(48, 120);
    rerender(<DescriptionCard description={SHORT} className="" />);
    expect(toggle()).toBeNull();
    expect(textRegion().textContent).toBe(SHORT);
  });

  it("ignores one pixel of rounding (UI-AC14)", () => {
    setHeights(121, 120);
    renderCard(SHORT);

    expect(toggle()).toBeNull();
  });

  it("sets the stacked line count from ROLE_DESCRIPTION_STACKED_LINES (UI-AC16)", () => {
    setHeights(96, 96);
    renderCard(SHORT);

    expect(textRegion().style.getPropertyValue("--description-lines")).toBe(String(ROLE_DESCRIPTION_STACKED_LINES));
  });

  it("works without ResizeObserver: no toggle, full text", () => {
    vi.unstubAllGlobals();
    vi.stubGlobal("ResizeObserver", undefined);
    setHeights(96, 96);
    renderCard(SHORT);

    expect(toggle()).toBeNull();
    expect(textRegion().textContent).toBe(SHORT);
  });
});

// The layout rules live in CSS, which jsdom does not lay out: they are checked as text.
describe("RolePageView.module.css, Description card rules (UI-AC14, UI-AC16, UI-AC17)", () => {
  const css = readFileSync(resolve(process.cwd(), "src/features/roles/components/page/RolePageView.module.css"), "utf8");

  function rule(selector: string, from = 0): string {
    const start = css.indexOf(`${selector} {`, from);
    if (start < 0) throw new Error(`No rule for ${selector}`);
    return css.slice(start, css.indexOf("}", start));
  }

  it("wraps long unbroken words inside the card and keeps the typed line breaks (UI-AC17)", () => {
    const description = rule(".description");
    expect(description).toContain("overflow-wrap: anywhere;");
    expect(description).toContain("white-space: pre-line;");
    expect(rule(".card")).toContain("min-width: 0;");
  });

  it("side by side: the card stretches to the row and the collapsed region adds no height (UI-AC14)", () => {
    expect(rule(".areaDescription")).toContain("align-self: stretch;");
    const clamp = rule(".descriptionClamp");
    expect(clamp).toContain("contain: size;");
    expect(clamp).toContain("flex: 1 1 0;");
    expect(clamp).toContain("overflow: hidden;");
    expect(rule(".grid")).toContain("align-items: start;");
  });

  it("stacked: the region is clamped to --description-lines lines below 960px (UI-AC16)", () => {
    const stacked = rule(".descriptionClamp", css.indexOf("@media (max-width: 959px)"));
    expect(stacked).toContain("max-height: calc(var(--description-lines) * var(--tl-body-lh));");
    expect(stacked).toContain("contain: none;");
  });

  it("on phone the toggle keeps the shared button's 48px height and only drops its full width (UI-AC15)", () => {
    const buttonCss = readFileSync(resolve(process.cwd(), "src/components/Button.module.css"), "utf8");
    const phoneButton = buttonCss.slice(buttonCss.indexOf("@media (max-width: 599px)"));
    expect(phoneButton).toContain("height: var(--tl-control-h-lg);");
    const phoneToggle = rule(".descriptionToggle > button", css.indexOf("@media (max-width: 599px)"));
    expect(phoneToggle).toContain("width: auto;");
    expect(phoneToggle).not.toContain("height");
  });

  it("clips the text, never hides it, and adds no motion (UI-AC15)", () => {
    const descriptionRules = [rule(".descriptionClamp"), rule(".descriptionClamp[data-clipped]"), rule(".description")];
    for (const text of descriptionRules) {
      expect(text).not.toMatch(/display:\s*none|visibility:\s*hidden|transition|animation/);
    }
  });
});
