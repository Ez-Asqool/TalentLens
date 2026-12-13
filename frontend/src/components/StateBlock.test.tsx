import { render, screen } from "@testing-library/react";
import { Inbox, RefreshCw, SearchX, TriangleAlert } from "lucide-react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import buttonStyles from "./Button.module.css";
import { StateBlock, type StateBlockLevel } from "./StateBlock";
import styles from "./StateBlock.module.css";

const moduleCss = readFileSync(resolve(process.cwd(), "src/components/StateBlock.module.css"), "utf8");

// The declarations of one rule of the module, by selector and media query (null: no media query).
function declarationsOf(selector: string, mediaQuery: string | null): string {
  const scope = mediaQuery === null ? moduleCss.split("@media")[0] : moduleCss.split(`@media ${mediaQuery}`)[1] ?? "";
  const escaped = selector.replace(/\./g, "\\.").replace(/\s+/g, "\\s+");
  const rule = scope.match(new RegExp(`(?:^|\\n|,\\s*)${escaped}\\s*(?:,[^{]*)?\\{([^}]*)\\}`));
  return rule?.[1] ?? "";
}

function renderLevel(level: StateBlockLevel, onRetry = vi.fn()) {
  return render(
    <StateBlock
      level={level}
      icon={TriangleAlert}
      tone="error"
      title="Candidates couldn’t be loaded"
      description="The connection was interrupted before the list arrived. Nothing has been lost."
      isAlert
      action={{ label: "Try again", icon: RefreshCw, onClick: onRetry }}
    />,
  );
}

function blockOf(heading: HTMLElement): HTMLElement {
  const block = heading.closest("section");
  if (block === null) throw new Error("The heading is not inside the block");
  return block;
}

describe("StateBlock levels (D-87)", () => {
  it.each([
    ["page", 1],
    ["area", 2],
    ["section", 3],
  ] as const)("gives a %s block an h%i and its level class", (level, headingLevel) => {
    renderLevel(level);

    const heading = screen.getByRole("heading", { level: headingLevel, name: "Candidates couldn’t be loaded" });
    expect(heading.className).toBe(styles.title);
    expect(blockOf(heading).classList.contains(styles[level])).toBe(true);
    expect(screen.getAllByRole("heading")).toHaveLength(1);
  });

  it.each([
    ["page", "primary"],
    ["area", "primary"],
    ["section", "secondary"],
  ] as const)("gives a %s block a %s button by default", (level, variant) => {
    renderLevel(level);

    const button = screen.getByRole("button", { name: "Try again" });
    expect(button.classList.contains(buttonStyles[variant])).toBe(true);
    expect(button.classList.contains(buttonStyles.tabletTouch)).toBe(true);
  });

  it("gives an area block a Secondary button when the same action is already next to it (Clear filters)", () => {
    render(
      <StateBlock
        level="area"
        icon={SearchX}
        tone="muted"
        title="No candidates match"
        action={{ label: "Clear filters", variant: "secondary", onClick: vi.fn() }}
      />,
    );

    const button = screen.getByRole("button", { name: "Clear filters" });
    expect(button.classList.contains(buttonStyles.secondary)).toBe(true);
    expect(button.classList.contains(buttonStyles.primary)).toBe(false);
  });

  it("calls the action and keeps the alert role of an error block", () => {
    const onRetry = vi.fn();
    renderLevel("area", onRetry);

    screen.getByRole("button", { name: "Try again" }).click();
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alert").textContent).toContain("Candidates couldn’t be loaded");
  });

  it("renders a link for an action with an address", () => {
    render(
      <StateBlock
        level="page"
        icon={SearchX}
        tone="accent"
        title="Role not found"
        action={{ label: "Back to roles", href: "/roles" }}
      />,
    );

    expect(screen.getByRole("link", { name: "Back to roles" }).getAttribute("href")).toBe("/roles");
  });

  it("uses headingLevel only to change the tag, and isFrameless only to drop the card", () => {
    render(
      <StateBlock level="area" headingLevel={3} icon={TriangleAlert} tone="error" title="Comparison couldn’t be loaded" isFrameless />,
    );

    const heading = screen.getByRole("heading", { level: 3 });
    const block = blockOf(heading);
    expect(block.classList.contains(styles.area)).toBe(true);
    expect(block.classList.contains(styles.frameless)).toBe(true);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("draws the icon in a rounded-square tile in the tone's colours, not alone", () => {
    const { container } = render(<StateBlock level="area" icon={Inbox} tone="muted" title="No candidates yet" />);

    const tile = container.querySelector(`.${styles.tile}`);
    expect(tile?.classList.contains(styles.muted)).toBe(true);
    expect(tile?.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("has no description or action row when neither is given", () => {
    const { container } = render(<StateBlock level="section" icon={Inbox} tone="muted" title="Nothing here" />);

    expect(container.querySelector("p")).toBeNull();
    expect(container.querySelector(`.${styles.actions}`)).toBeNull();
  });
});

// The values of the design's "State blocks" section and the --tl-state-* tokens.
describe("StateBlock styles (D-87, UI-B10, UI-AC11)", () => {
  it("draws the white card with the card edge and shadow", () => {
    const block = declarationsOf(".block", null);
    expect(block).toContain("background: var(--tl-surface)");
    expect(block).toContain("border: 1px solid var(--tl-card-edge)");
    expect(block).toContain("border-radius: var(--tl-radius-card)");
    expect(block).toContain("box-shadow: var(--tl-shadow-card)");
    expect(block).toContain("gap: var(--tl-space-1_5)");
  });

  it("centres page and area blocks at --tl-state-width with --tl-state-pad, and pads section blocks less", () => {
    const pageAndArea = declarationsOf(".page", null);
    expect(pageAndArea).toContain("max-width: var(--tl-state-width)");
    expect(pageAndArea).toContain("margin: 0 auto");
    expect(pageAndArea).toContain("padding: var(--tl-state-pad)");
    expect(moduleCss).toMatch(/\.page,\s*\.area\s*\{/);

    const section = declarationsOf(".section", null);
    expect(section).toContain("padding: var(--tl-state-pad-section)");
    expect(section).not.toContain("max-width");
  });

  it("uses a rounded-square tile of --tl-state-tile with the --tl-state-icon glyph, never a circle", () => {
    const tile = declarationsOf(".tile", null);
    expect(tile).toContain("width: var(--tl-state-tile)");
    expect(tile).toContain("height: var(--tl-state-tile)");
    expect(tile).toContain("border-radius: var(--tl-radius-xl)");
    expect(tile).not.toContain("50%");
    expect(declarationsOf(".tile svg", null)).toContain("width: var(--tl-state-icon)");
  });

  it("gives each tone its tile colours", () => {
    expect(declarationsOf(".accent", null)).toContain("background: var(--tl-accent-tint)");
    expect(declarationsOf(".accent", null)).toContain("color: var(--tl-accent)");
    expect(declarationsOf(".error", null)).toContain("background: var(--tl-error-tint)");
    expect(declarationsOf(".error", null)).toContain("color: var(--tl-error)");
    expect(declarationsOf(".muted", null)).toContain("background: var(--tl-surface-alt)");
    expect(declarationsOf(".muted", null)).toContain("color: var(--tl-ink-muted)");
  });

  // System Pages.dc.html: the title font, accent, 600, 30 / 36 px, -0.005em.
  it("draws the page h1 in the page-title style at 30 px", () => {
    const pageTitle = declarationsOf(".page .title", null);
    expect(pageTitle).toContain("font-family: var(--tl-font-title)");
    expect(pageTitle).toContain("color: var(--tl-accent)");
    expect(pageTitle).toContain("font-size: var(--tl-title-size-sm)");
    expect(pageTitle).toContain("line-height: var(--tl-title-lh-sm)");
    expect(pageTitle).toContain("letter-spacing: var(--tl-h2-track)");
    expect(declarationsOf(".title", null)).toContain("font-weight: 600");
  });

  it("draws the area h2 in ink Fira Sans at 30 px and the section h3 at 20 px", () => {
    const areaTitle = declarationsOf(".area .title", null);
    expect(areaTitle).toContain("font-family: var(--tl-font-sans)");
    expect(areaTitle).toContain("font-size: var(--tl-h2-size)");
    expect(areaTitle).toContain("color: var(--tl-ink)");

    const sectionTitle = declarationsOf(".section .title", null);
    expect(sectionTitle).toContain("font-family: var(--tl-font-sans)");
    expect(sectionTitle).toContain("font-size: var(--tl-state-title-section)");
    expect(sectionTitle).toContain("color: var(--tl-ink)");
  });

  it("balances the one sentence at --tl-state-measure", () => {
    const description = declarationsOf(".description", null);
    expect(description).toContain("max-width: var(--tl-state-measure)");
    expect(description).toContain("text-wrap: balance");
    expect(description).toContain("color: var(--tl-ink-muted)");
  });

  it("sets the button label to --tl-state-btn-size", () => {
    expect(moduleCss).toMatch(/\.block \.actions :is\(a, button\)\s*\{\s*font-size: var\(--tl-state-btn-size\);/);
  });

  it("keeps the same values on phone: only the action row stretches, so the button goes full width", () => {
    const phone = moduleCss.split("@media (max-width: 599px)")[1] ?? "";
    expect(phone).toMatch(/\.actions\s*\{\s*align-self: stretch;\s*\}\s*\}\s*$/);
    expect(moduleCss.match(/@media/g)).toHaveLength(1);
  });
});
