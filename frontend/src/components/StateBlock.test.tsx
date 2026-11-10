import { render, screen } from "@testing-library/react";
import { SearchX } from "lucide-react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CandidateNotFound, PageNotFound, RoleNotFound } from "./NotFoundStates";
import { StateBlock } from "./StateBlock";
import styles from "./StateBlock.module.css";

const moduleCss = readFileSync(resolve(process.cwd(), "src/components/StateBlock.module.css"), "utf8");

// The declarations of one rule of the module, by selector and media query (null: no media query).
function declarationsOf(selector: string, mediaQuery: string | null): string {
  const scope = mediaQuery === null ? moduleCss.split("@media")[0] : moduleCss.split(`@media ${mediaQuery}`)[1] ?? "";
  const rule = scope.match(new RegExp(`\\.${selector}\\s*\\{([^}]*)\\}`));
  return rule?.[1] ?? "";
}

describe("StateBlock headings (UI-B10, UI-AC11)", () => {
  it("gives a page heading the page-title class and other headings the state-title class", () => {
    const { rerender } = render(<StateBlock icon={SearchX} tone="muted" title="Role not found" isPageHeading />);
    expect(screen.getByRole("heading", { level: 1 }).className).toBe(styles.pageTitle);

    rerender(<StateBlock icon={SearchX} tone="muted" title="No candidates" />);
    expect(screen.getByRole("heading", { level: 2 }).className).toBe(styles.title);
  });

  it.each([
    ["Page not found", () => <PageNotFound />],
    ["Role not found", () => <RoleNotFound />],
    ["Candidate not found", () => <CandidateNotFound listHref="/roles/r1/candidates" />],
  ])("draws the h1 of %s in the page-title style", (name, NotFound) => {
    render(<NotFound />);

    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings.map((heading) => heading.textContent)).toEqual([name]);
    expect(headings[0].className).toBe(styles.pageTitle);
  });

  // System Pages.dc.html: the title font, accent, 600, 30 / 36 px, -0.005em; the same size as the
  // other state h1s (for example Candidate details and the evaluation page).
  it("uses the title font in the accent colour at the state title size, the same at every width", () => {
    const pageTitle = declarationsOf("pageTitle", null);
    expect(pageTitle).toContain("font-family: var(--tl-font-title)");
    expect(pageTitle).toContain("color: var(--tl-accent)");
    expect(pageTitle).toContain("font-weight: 600");
    expect(pageTitle).toContain("font-size: var(--tl-title-size-sm)");
    expect(pageTitle).toContain("line-height: var(--tl-title-lh-sm)");
    expect(pageTitle).toContain("letter-spacing: var(--tl-h2-track)");
    expect(pageTitle).not.toContain("--tl-font-serif");
    expect(declarationsOf("pageTitle", "(max-width: 599px)")).toBe("");
  });
});
