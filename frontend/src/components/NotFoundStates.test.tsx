import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import buttonStyles from "./Button.module.css";
import { CandidateNotFound, PageNotFound, RoleNotFound } from "./NotFoundStates";
import styles from "./StateBlock.module.css";

describe("Not found pages (UI-B10, UI-AC11, D-87)", () => {
  it.each([
    ["Page not found", "lucide-map-pin-off", "Go to Roles", "/roles", () => <PageNotFound />],
    ["Role not found", "lucide-search-x", "Back to roles", "/roles", () => <RoleNotFound />],
    [
      "Candidate not found",
      "lucide-search-x",
      "Back to candidates",
      "/roles/r1/candidates?page=2",
      () => <CandidateNotFound listHref="/roles/r1/candidates?page=2" />,
    ],
  ])("draws %s as a page-level block: h1, orange %s tile, Primary %s", (name, iconClass, buttonName, href, NotFound) => {
    const { container } = render(<NotFound />);

    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings.map((heading) => heading.textContent)).toEqual([name]);
    expect(headings[0].closest("section")?.classList.contains(styles.page)).toBe(true);

    const tile = container.querySelector(`.${styles.tile}`);
    expect(tile?.classList.contains(styles.accent)).toBe(true);
    expect(tile?.querySelector("svg")?.classList.contains(iconClass)).toBe(true);

    const link = screen.getByRole("link", { name: buttonName });
    expect(link.getAttribute("href")).toBe(href);
    expect(link.classList.contains(buttonStyles.primary)).toBe(true);
  });
});
